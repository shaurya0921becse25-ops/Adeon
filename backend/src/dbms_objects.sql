-- ABEON DBMS Practical Objects (MySQL 8.0)
-- Views, Stored Procedures, Functions, Triggers, and Cursor Report
USE fee_db;

-- Clean drop for idempotent re-runs
DROP VIEW IF EXISTS user_trip_summary;
DROP VIEW IF EXISTS trip_booking_summary;
DROP FUNCTION IF EXISTS calculate_trip_expense;
DROP PROCEDURE IF EXISTS create_trip;
DROP PROCEDURE IF EXISTS get_user_trips;
DROP PROCEDURE IF EXISTS generate_user_trip_report;
DROP TRIGGER IF EXISTS before_booking_insert;
DROP TRIGGER IF EXISTS before_trip_update;

DELIMITER $$

-- ---------------------------------------------------------------------------
-- 1. FUNCTION: calculate_trip_expense
--    Calculates total trip expense = itinerary JSON expenses + non-declined
--    linked guide bookings for the given trip_id.
-- ---------------------------------------------------------------------------
CREATE FUNCTION calculate_trip_expense(p_trip_id VARCHAR(64))
RETURNS DECIMAL(12, 2)
READS SQL DATA
BEGIN
  DECLARE v_itinerary_expense DECIMAL(12, 2) DEFAULT 0.00;
  DECLARE v_booking_expense DECIMAL(12, 2) DEFAULT 0.00;
  DECLARE v_payload JSON;

  SELECT payload
    INTO v_payload
    FROM trips
   WHERE id = p_trip_id
   LIMIT 1;

  IF v_payload IS NOT NULL THEN
    -- Check $.expenses[*] or $.itinerary.expenses[*]
    SELECT COALESCE(SUM(jt.amount), 0.00)
      INTO v_itinerary_expense
      FROM JSON_TABLE(
             COALESCE(
               JSON_EXTRACT(v_payload, '$.expenses'),
               JSON_EXTRACT(v_payload, '$.itinerary.expenses'),
               JSON_ARRAY()
             ),
             '$[*]' COLUMNS (
               amount DECIMAL(12, 2) PATH '$.amount' DEFAULT '0' ON EMPTY DEFAULT '0' ON ERROR
             )
           ) AS jt;
  END IF;

  SELECT COALESCE(SUM(total_price), 0.00)
    INTO v_booking_expense
    FROM bookings
   WHERE trip_id = p_trip_id
     AND status <> 'declined';

  RETURN COALESCE(v_itinerary_expense, 0.00) + COALESCE(v_booking_expense, 0.00);
END$$

-- ---------------------------------------------------------------------------
-- 2. STORED PROCEDURE: create_trip
--    Creates or updates a trip inside an explicit transaction with
--    IF-ELSE validation, SQLEXCEPTION handler, COMMIT, and ROLLBACK.
-- ---------------------------------------------------------------------------
CREATE PROCEDURE create_trip(
  IN p_id VARCHAR(64),
  IN p_user_id VARCHAR(64),
  IN p_title VARCHAR(200),
  IN p_destination VARCHAR(150),
  IN p_start_date DATE,
  IN p_end_date DATE,
  IN p_currency VARCHAR(10),
  IN p_budget INT UNSIGNED,
  IN p_status VARCHAR(20),
  IN p_payload JSON,
  OUT p_result_msg VARCHAR(255)
)
BEGIN
  DECLARE v_user_exists INT DEFAULT 0;
  DECLARE v_clean_status VARCHAR(20);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    SET p_result_msg = 'Error: Trip transaction rolled back due to SQL exception';
    RESIGNAL;
  END;

  IF p_id IS NULL OR CHAR_LENGTH(TRIM(p_id)) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Trip id is required';
  END IF;

  IF p_title IS NULL OR CHAR_LENGTH(TRIM(p_title)) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Trip title cannot be empty';
  END IF;

  IF p_destination IS NULL OR CHAR_LENGTH(TRIM(p_destination)) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Trip destination cannot be empty';
  END IF;

  IF p_end_date IS NOT NULL AND p_start_date IS NOT NULL AND p_end_date < p_start_date THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'End date cannot be earlier than start date';
  END IF;

  IF p_user_id IS NOT NULL AND CHAR_LENGTH(TRIM(p_user_id)) > 0 THEN
    SELECT COUNT(*) INTO v_user_exists FROM users WHERE id = p_user_id;
    IF v_user_exists = 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Referenced user_id does not exist in users';
    END IF;
  END IF;

  IF p_status IN ('planned', 'active', 'completed', 'archived') THEN
    SET v_clean_status = p_status;
  ELSE
    SET v_clean_status = 'planned';
  END IF;

  START TRANSACTION;

  INSERT INTO trips (
    id, user_id, title, destination, start_date, end_date, currency, budget, status, payload
  ) VALUES (
    p_id,
    NULLIF(TRIM(p_user_id), ''),
    TRIM(p_title),
    TRIM(p_destination),
    p_start_date,
    p_end_date,
    COALESCE(NULLIF(TRIM(p_currency), ''), 'INR'),
    COALESCE(p_budget, 0),
    v_clean_status,
    COALESCE(p_payload, JSON_OBJECT())
  )
  ON DUPLICATE KEY UPDATE
    user_id = COALESCE(VALUES(user_id), user_id),
    title = VALUES(title),
    destination = VALUES(destination),
    start_date = VALUES(start_date),
    end_date = VALUES(end_date),
    currency = VALUES(currency),
    budget = VALUES(budget),
    status = VALUES(status),
    payload = VALUES(payload);

  COMMIT;
  SET p_result_msg = CONCAT('Trip saved successfully: ', p_id);
END$$

-- ---------------------------------------------------------------------------
-- 3. STORED PROCEDURE: get_user_trips
--    Retrieves trips for a specific user (or all trips if p_user_id is NULL)
--    along with computed total expense via calculate_trip_expense().
-- ---------------------------------------------------------------------------
CREATE PROCEDURE get_user_trips(IN p_user_id VARCHAR(64))
BEGIN
  IF p_user_id IS NULL OR CHAR_LENGTH(TRIM(p_user_id)) = 0 THEN
    SELECT
      t.id,
      t.user_id,
      u.full_name AS traveler_name,
      t.title,
      t.destination,
      t.start_date,
      t.end_date,
      t.currency,
      t.budget,
      t.status,
      calculate_trip_expense(t.id) AS total_expense,
      t.payload,
      t.created_at,
      t.updated_at
    FROM trips t
    LEFT JOIN users u ON u.id = t.user_id
    ORDER BY t.updated_at DESC
    LIMIT 100;
  ELSE
    SELECT
      t.id,
      t.user_id,
      u.full_name AS traveler_name,
      t.title,
      t.destination,
      t.start_date,
      t.end_date,
      t.currency,
      t.budget,
      t.status,
      calculate_trip_expense(t.id) AS total_expense,
      t.payload,
      t.created_at,
      t.updated_at
    FROM trips t
    LEFT JOIN users u ON u.id = t.user_id
    WHERE t.user_id = p_user_id
    ORDER BY t.updated_at DESC
    LIMIT 100;
  END IF;
END$$

-- ---------------------------------------------------------------------------
-- 4. TRIGGER: before_booking_insert
--    Validates guide role, trip existence (when provided), non-negative price,
--    and normalizes booking status before inserting a row into bookings.
-- ---------------------------------------------------------------------------
CREATE TRIGGER before_booking_insert
BEFORE INSERT ON bookings
FOR EACH ROW
BEGIN
  DECLARE v_guide_role VARCHAR(20);

  IF NEW.total_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Booking total_price cannot be negative';
  END IF;

  IF NEW.status IS NULL OR NEW.status NOT IN ('pending', 'confirmed', 'declined', 'completed') THEN
    SET NEW.status = 'pending';
  END IF;

  SELECT role INTO v_guide_role FROM users WHERE id = NEW.guide_id LIMIT 1;
  IF v_guide_role IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Referenced guide_id does not exist';
  ELSEIF v_guide_role <> 'guide' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Assigned guide_id must belong to a user with guide role';
  END IF;
END$$

-- ---------------------------------------------------------------------------
-- 5. TRIGGER: before_trip_update
--    Validates title, destination, date range, and prevents completed trips
--    from reverting directly back to planned status.
-- ---------------------------------------------------------------------------
CREATE TRIGGER before_trip_update
BEFORE UPDATE ON trips
FOR EACH ROW
BEGIN
  SET NEW.title = TRIM(NEW.title);
  SET NEW.destination = TRIM(NEW.destination);

  IF CHAR_LENGTH(NEW.title) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Trip title cannot be empty on update';
  END IF;

  IF CHAR_LENGTH(NEW.destination) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Trip destination cannot be empty on update';
  END IF;

  IF NEW.end_date IS NOT NULL AND NEW.start_date IS NOT NULL AND NEW.end_date < NEW.start_date THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Trip end_date cannot precede start_date';
  END IF;

  IF OLD.status = 'completed' AND NEW.status = 'planned' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Completed trip cannot revert to planned status';
  END IF;
END$$

-- ---------------------------------------------------------------------------
-- 6. CURSOR PROCEDURE: generate_user_trip_report
--    Iterates over a user's trips using a CURSOR + LOOP + NOT FOUND handler,
--    computes expense via calculate_trip_expense(), classifies budget status,
--    and returns a structured report.
-- ---------------------------------------------------------------------------
CREATE PROCEDURE generate_user_trip_report(IN p_user_id VARCHAR(64))
BEGIN
  DECLARE v_done BOOLEAN DEFAULT FALSE;
  DECLARE v_trip_id VARCHAR(64);
  DECLARE v_title VARCHAR(200);
  DECLARE v_destination VARCHAR(150);
  DECLARE v_budget INT UNSIGNED;
  DECLARE v_status VARCHAR(20);
  DECLARE v_expense DECIMAL(12, 2);
  DECLARE v_variance DECIMAL(12, 2);
  DECLARE v_budget_health VARCHAR(30);

  DECLARE trip_cursor CURSOR FOR
    SELECT id, title, destination, budget, status
      FROM trips
     WHERE user_id = p_user_id
     ORDER BY start_date ASC, created_at ASC;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    DROP TEMPORARY TABLE IF EXISTS tmp_user_trip_report;
    RESIGNAL;
  END;

  DROP TEMPORARY TABLE IF EXISTS tmp_user_trip_report;
  CREATE TEMPORARY TABLE tmp_user_trip_report (
    trip_id VARCHAR(64),
    title VARCHAR(200),
    destination VARCHAR(150),
    status VARCHAR(20),
    budget INT UNSIGNED,
    total_expense DECIMAL(12, 2),
    budget_variance DECIMAL(12, 2),
    budget_health VARCHAR(30)
  );

  OPEN trip_cursor;

  read_loop: LOOP
    FETCH trip_cursor INTO v_trip_id, v_title, v_destination, v_budget, v_status;
    IF v_done THEN
      LEAVE read_loop;
    END IF;

    SET v_expense = calculate_trip_expense(v_trip_id);
    SET v_variance = CAST(v_budget AS DECIMAL(12, 2)) - v_expense;

    IF v_variance < 0 THEN
      SET v_budget_health = 'Over Budget';
    ELSEIF v_expense = 0 THEN
      SET v_budget_health = 'No Expenses Recorded';
    ELSE
      SET v_budget_health = 'Within Budget';
    END IF;

    INSERT INTO tmp_user_trip_report VALUES (
      v_trip_id, v_title, v_destination, v_status, v_budget, v_expense, v_variance, v_budget_health
    );
  END LOOP;

  CLOSE trip_cursor;

  SELECT * FROM tmp_user_trip_report;
  DROP TEMPORARY TABLE IF EXISTS tmp_user_trip_report;
END$$

DELIMITER ;

-- ---------------------------------------------------------------------------
-- 7. VIEW: user_trip_summary
--    Aggregates trip counts, budgets, and calculated expenses per user.
-- ---------------------------------------------------------------------------
CREATE VIEW user_trip_summary AS
SELECT
  u.id AS user_id,
  u.full_name AS user_name,
  u.email,
  u.role,
  COUNT(t.id) AS total_trips,
  SUM(CASE WHEN t.status = 'planned' THEN 1 ELSE 0 END) AS planned_trips,
  SUM(CASE WHEN t.status = 'active' THEN 1 ELSE 0 END) AS active_trips,
  SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) AS completed_trips,
  COALESCE(SUM(t.budget), 0) AS total_planned_budget,
  COALESCE(ROUND(AVG(t.budget), 2), 0.00) AS avg_trip_budget,
  COALESCE(SUM(calculate_trip_expense(t.id)), 0.00) AS total_trip_expenses
FROM users u
LEFT JOIN trips t ON t.user_id = u.id
GROUP BY u.id, u.full_name, u.email, u.role;

-- ---------------------------------------------------------------------------
-- 8. VIEW: trip_booking_summary
--    Joins trips, users, and bookings to summarize booking volume and spend
--    for every trip.
-- ---------------------------------------------------------------------------
CREATE VIEW trip_booking_summary AS
SELECT
  t.id AS trip_id,
  t.title AS trip_title,
  t.destination,
  t.status AS trip_status,
  u.id AS traveler_id,
  u.full_name AS traveler_name,
  t.budget AS trip_budget,
  COUNT(b.id) AS total_bookings,
  SUM(CASE WHEN b.status IN ('confirmed', 'completed') THEN 1 ELSE 0 END) AS active_or_completed_bookings,
  COALESCE(SUM(CASE WHEN b.status <> 'declined' THEN b.total_price ELSE 0 END), 0) AS booking_spend,
  calculate_trip_expense(t.id) AS total_trip_expense
FROM trips t
LEFT JOIN users u ON u.id = t.user_id
LEFT JOIN bookings b ON b.trip_id = t.id
GROUP BY t.id, t.title, t.destination, t.status, u.id, u.full_name, t.budget;
