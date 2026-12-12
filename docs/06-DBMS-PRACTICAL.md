# CHITKARA UNIVERSITY
## DBMS Project-Based Evaluation (24CSE0209)

---

# 1. Title Page

**Project Title:** Abeon — Travel Planning, Guide Booking, and Community Platform (Relational Database Implementation)  
**Course:** Database Management Systems (24CSE0209)  
**Institution:** Chitkara University  
**Database Engine:** MySQL 8.0.40 (`InnoDB`, `utf8mb4_unicode_ci`)  
**Database Schema Name:** `fee_db`  
**Application Stack:** React + Vite (Frontend), Node.js + Express 5 + `mysql2` (Backend)

> **Formatting Specification (University Circular):**  
> Font: Times New Roman | Main Headings: 16 pt, Bold, Left-Aligned | Subheadings: 14 pt, Bold, Left-Aligned | Body Paragraphs: 12 pt, Justified, Line Spacing 1.5 | Table & Figure Captions: 10 pt, Centred.

---

# 2. Table of Contents

1. Title Page
2. Table of Contents
3. Introduction
4. Case Study – Abeon Travel Planning System
5. ER Diagram
6. Database Schema
7. Normalization Explanation (1NF, 2NF, 3NF)
8. Use Cases with Problem Statements
9. SQL Queries for Each Use Case (with Execution Outputs)
10. Stored Procedures and Their Outputs
11. Functions and Their Outputs
12. Triggers and Their Outputs
13. Cursor Implementation and Output
14. Exception Handling and Transaction Examples
15. Actual Execution Logs and Results
16. Conclusion

---

# 3. Introduction

Modern travel planning applications require reliable, ACID-compliant persistence for user accounts, multi-day trip itineraries, local guide service bookings, community travel tips, and traveler–guide chat threads. The **Abeon** platform combines an interactive React itinerary planner and guide marketplace with an Express.js REST API backed by **MySQL 8.0 (`fee_db`)**.

To satisfy the **Chitkara University DBMS Project-Based Evaluation (24CSE0209)**, the `fee_db` schema was audited, backed up, and upgraded with full referential integrity, `CHECK` constraints, views, stored procedures, user-defined functions, triggers, a cursor-driven reporting procedure, explicit transaction management (`COMMIT` / `ROLLBACK`), and MySQL exception handling (`SQLEXCEPTION` / `SIGNAL SQLSTATE '45000'`).

---

# 4. Case Study – Abeon Travel Planning System

**Abeon** serves two primary user roles:
- **Travelers (`role = 'traveler'`)**: Plan trips with destinations, date ranges, budgets, and itinerary expenses; book local guides; share destination tips in the community feed; and message guides directly.
- **Local Guides (`role = 'guide'`)**: Receive and manage service bookings (`pending`, `confirmed`, `declined`, `completed`), track completed booking revenue, and communicate with travelers.

### Schema Upgrade Rationale
During the initial database inspection, the live `fee_db` database contained five base tables (`users`, `trips`, `bookings`, `community_posts`, `chat_messages`), but `bookings` lacked a `trip_id` foreign key linking a guide booking to a specific trip. Without `bookings.trip_id`, `trip_booking_summary` and `calculate_trip_expense(trip_id)` could not accurately attribute bookings to individual trips. Adding `bookings.trip_id` (`VARCHAR(64) NULL`, `FOREIGN KEY REFERENCES trips(id) ON DELETE SET NULL ON UPDATE CASCADE`) and explicit `CHECK` constraints resolved this gap with the smallest possible schema change while preserving all five existing tables.

---

# 5. ER Diagram

The following Entity-Relationship Diagram reflects the **actual implemented `fee_db` schema** in MySQL 8.0:

```mermaid
erDiagram
    USERS {
        varchar(64) id PK
        varchar(120) name
        varchar(120) full_name
        varchar(191) email UK
        varchar(255) password_hash
        enum role "traveler | guide"
        text avatar
        varchar(80) handle
        tinyint(1) is_google_auth
        timestamp created_at
        timestamp updated_at
    }

    TRIPS {
        varchar(64) id PK
        varchar(64) user_id FK
        varchar(200) title
        varchar(150) destination
        date start_date
        date end_date
        varchar(10) currency
        int_unsigned budget
        enum status "planned | active | completed | archived"
        json payload
        timestamp created_at
        timestamp updated_at
    }

    BOOKINGS {
        varchar(64) id PK
        varchar(64) service_id
        varchar(64) guide_id FK
        varchar(64) traveler_id FK
        varchar(64) trip_id FK
        enum status "pending | confirmed | declined | completed"
        date booking_date
        int_unsigned total_price
        json payload
        timestamp created_at
        timestamp updated_at
    }

    COMMUNITY_POSTS {
        varchar(64) id PK
        varchar(64) author_id FK
        varchar(120) author_name
        varchar(100) city
        varchar(60) category
        varchar(255) title
        text body
        int_unsigned helpful_count
        json payload
        timestamp created_at
        timestamp updated_at
    }

    CHAT_MESSAGES {
        bigint_unsigned id PK
        varchar(64) thread_id
        varchar(64) sender_id FK
        enum sender_role "traveler | guide"
        text body
        timestamp created_at
    }

    USERS ||--o{ TRIPS : "plans (1:N)"
    USERS ||--o{ BOOKINGS : "books as traveler (1:N)"
    USERS ||--o{ BOOKINGS : "fulfills as guide (1:N)"
    TRIPS ||--o{ BOOKINGS : "includes (1:N)"
    USERS ||--o{ COMMUNITY_POSTS : "authors (1:N)"
    USERS ||--o{ CHAT_MESSAGES : "sends (1:N)"
```

*Figure 1: Entity-Relationship Diagram of the `fee_db` Database (Actual Implemented Schema)*

### Cardinality Summary
- **`USERS` to `TRIPS` (1:N)**: One user can plan zero or more trips; each trip belongs to at most one user (`fk_trips_user`).
- **`USERS` to `BOOKINGS` (1:N as Traveler, 1:N as Guide; M:N between Travelers and Guides)**: A traveler can make many bookings and a guide can fulfill many bookings (`fk_bookings_traveler`, `fk_bookings_guide`), forming a many-to-many association between travelers and guides resolved by `BOOKINGS`.
- **`TRIPS` to `BOOKINGS` (1:N)**: One trip can include zero or more guide bookings (`fk_bookings_trip`).
- **`USERS` to `COMMUNITY_POSTS` (1:N)**: One user can author many community posts (`fk_community_posts_author`).
- **`USERS` to `CHAT_MESSAGES` (1:N)**: One user can send many chat messages (`fk_chat_messages_sender`).

---

# 6. Database Schema & ER-to-Relational Model Mapping

### ER-to-Relational Mapping Rules Applied
1. **Strong Entities → Relations (Tables)**: Each strong entity (`USERS`, `TRIPS`, `BOOKINGS`, `COMMUNITY_POSTS`, `CHAT_MESSAGES`) maps directly to a relational table with its simple primary key (`id`).
2. **Unique & Multi-Valued / Semi-Structured Attributes**: `users.email` maps to a `UNIQUE` key constraint. Nested itinerary UI metadata in `trips`, `bookings`, and `community_posts` is stored in a `JSON` `payload` column while all relational, filterable, and constrained attributes remain atomic columns.
3. **1:N Relationships → Foreign Key on the N-Side**:
   - `USERS (1) — plans → TRIPS (N)` maps to `trips.user_id` referencing `users(id)` (`ON DELETE SET NULL ON UPDATE CASCADE`).
   - `TRIPS (1) — includes → BOOKINGS (N)` maps to `bookings.trip_id` referencing `trips(id)` (`ON DELETE SET NULL ON UPDATE CASCADE`).
   - `USERS (1) — authors → COMMUNITY_POSTS (N)` maps to `community_posts.author_id` referencing `users(id)` (`ON DELETE SET NULL ON UPDATE CASCADE`).
   - `USERS (1) — sends → CHAT_MESSAGES (N)` maps to `chat_messages.sender_id` referencing `users(id)` (`ON DELETE CASCADE ON UPDATE CASCADE`).
4. **M:N Relationship (Travelers ↔ Guides) → Associative Relation (`BOOKINGS`)**:
   - A traveler can book many guides and a guide can accept many bookings. This M:N relationship is resolved into the `bookings` table carrying two foreign keys to `users(id)`: `traveler_id` (`ON DELETE SET NULL`) and `guide_id` (`ON DELETE RESTRICT`).

### Relational Schema Notation
- **users**(**<u>id</u>**, name, full_name, *email* [UQ], password_hash, role, avatar, handle, is_google_auth, created_at, updated_at)
- **trips**(**<u>id</u>**, *user_id* [FK → `users.id`], title, destination, start_date, end_date, currency, budget, status, payload, created_at, updated_at)
- **bookings**(**<u>id</u>**, service_id, *guide_id* [FK → `users.id`], *traveler_id* [FK → `users.id`], *trip_id* [FK → `trips.id`], status, booking_date, total_price, payload, created_at, updated_at)
- **community_posts**(**<u>id</u>**, *author_id* [FK → `users.id`], author_name, city, category, title, body, helpful_count, payload, created_at, updated_at)
- **chat_messages**(**<u>id</u>**, thread_id, *sender_id* [FK → `users.id`], sender_role, body, created_at)

### Constraints Summary

| Table | Primary Key | Foreign Keys | Unique / Check / Default Constraints |
| :--- | :--- | :--- | :--- |
| `users` | `id` | — | `UNIQUE (email)`, `NOT NULL` on core fields, `DEFAULT 'traveler'` on `role` |
| `trips` | `id` | `fk_trips_user` (`user_id` → `users.id`, `ON DELETE SET NULL`) | `chk_trips_dates` (`end_date >= start_date`), `chk_trips_budget` (`budget >= 0`), `DEFAULT 'INR'` |
| `bookings` | `id` | `fk_bookings_guide` (`guide_id` → `users.id`, `ON DELETE RESTRICT`), `fk_bookings_traveler` (`traveler_id` → `users.id`, `ON DELETE SET NULL`), `fk_bookings_trip` (`trip_id` → `trips.id`, `ON DELETE SET NULL`) | `chk_bookings_price` (`total_price >= 0`), `DEFAULT 'pending'` |
| `community_posts` | `id` | `fk_community_posts_author` (`author_id` → `users.id`, `ON DELETE SET NULL`) | `chk_posts_helpful` (`helpful_count >= 0`), `DEFAULT 0` |
| `chat_messages` | `id` (`AUTO_INCREMENT`) | `fk_chat_messages_sender` (`sender_id` → `users.id`, `ON DELETE CASCADE`) | `NOT NULL` on `thread_id`, `sender_id`, `sender_role`, `body` |

*Table 1: Constraints and Referential Integrity Matrix for `fee_db`*

---

# 7. Normalization Explanation

### Functional Dependencies (FDs)
- **`users`**: `id → {name, full_name, email, password_hash, role, avatar, handle, is_google_auth, created_at, updated_at}`; `email → id` (candidate key).
- **`trips`**: `id → {user_id, title, destination, start_date, end_date, currency, budget, status, payload, created_at, updated_at}`.
- **`bookings`**: `id → {service_id, guide_id, traveler_id, trip_id, status, booking_date, total_price, payload, created_at, updated_at}`.
- **`community_posts`**: `id → {author_id, author_name, city, category, title, body, helpful_count, payload, created_at, updated_at}`.
- **`chat_messages`**: `id → {thread_id, sender_id, sender_role, body, created_at}`.

1. **First Normal Form (1NF)**  
   Every relational column in `users`, `trips`, `bookings`, `community_posts`, and `chat_messages` stores atomic scalar values (e.g., `title`, `destination`, `start_date`, `budget`, `total_price`, `status`), and each table has a single-column primary key (`id`) with no repeating column groups. Semi-structured UI state is isolated in `payload` (`JSON`) only for non-relational itinerary presentation metadata, while all queried/constrained attributes remain atomic relational columns.

2. **Second Normal Form (2NF)**  
   All five tables have single-attribute primary keys (`id`). Consequently, no non-key attribute can be partially dependent on a subset of a composite primary key; every non-key column is fully functionally dependent on the primary key.

3. **Third Normal Form (3NF)**  
   Non-key attributes depend strictly on the primary key of their own table and not transitively on another non-key attribute:
   - `trips` stores `user_id` rather than duplicating `user_name` or `user_email`.
   - `bookings` references `guide_id`, `traveler_id`, and `trip_id` rather than duplicating guide profiles or trip titles.
   - `chat_messages` references `sender_id` rather than duplicating sender names.
   - *(Note: `community_posts.author_name` is retained as a display fallback for guest/unauthenticated posts when `author_id` is `NULL`.)*

---

# 8. Use Cases with Problem Statements

| Use Case ID | Use Case Title | Problem Statement |
| :--- | :--- | :--- |
| **UC-1** | Traveler Trip & Budget Summary | Travelers need a consolidated overview of their planned, active, and completed trips along with total planned budgets and actual calculated expenses. |
| **UC-2** | Trip-to-Booking Cost Aggregation | Travelers and admins need to see how many guide bookings are attached to each trip, how many are confirmed/completed, and the total spend per trip. |
| **UC-3** | Transactional Trip Creation | Creating or updating a trip must validate title, destination, date order, and user existence atomically, rolling back on any failure. |
| **UC-4** | User-Scoped Trip Retrieval | The application needs to fetch a specific traveler's trips ordered by most recently updated, enriched with real-time calculated expenses. |
| **UC-5** | Dynamic Trip Expense Calculation | Total trip expense must combine itinerary expenses stored in `trips.payload` with non-declined linked bookings in `bookings`. |
| **UC-6** | Booking & Trip Integrity Guards | Invalid bookings (negative price or non-guide `guide_id`) and invalid trip updates (empty title, reversed dates, completed → planned regression) must be blocked at the database layer. |
| **UC-7** | Cursor-Based Budget Health Report | A traveler needs a row-by-row trip audit classifying each trip as `Within Budget`, `Over Budget`, or `No Expenses Recorded`. |

*Table 2: Abeon DBMS Use Cases and Problem Statements*

---

# 9. SQL Queries for Each Use Case (Views & Joins)

### View 1: `user_trip_summary`
```sql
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
```

**Observed Output (`SELECT * FROM user_trip_summary;`):**
```text
user_id            user_name                   email                                        role      total_trips  planned_trips  active_trips  completed_trips  total_planned_budget  avg_trip_budget  total_trip_expenses
guide-agam-demo    Agam Sharma                 demo2@gmail.com                              guide     0            0              0             0                0                     0.00             0.00
usr-1796647347708  Community Persistence Test  community-persistence-20261207@example.test  traveler  0            0              0             0                0                     0.00             0.00
usr-mira-demo      Mira Kapoor                 mira.demo@gmail.com                          traveler  2            2              0             0                53000                 26500.00         5000.00
usr-nisha-demo     Nisha Rao                   nisha.demo@gmail.com                         guide     0            0              0             0                0                     0.00             0.00
usr-rahul-demo     Rahul Verma                 rahul.demo@gmail.com                         traveler  1            0              1             0                32000                 32000.00         1800.00
usr-traveler-demo  Aarav Mehta                 demo1@gmail.com                              traveler  2            2              0             0                74000                 37000.00         5100.00
```

### View 2: `trip_booking_summary`
```sql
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
```

**Observed Output (`SELECT * FROM trip_booking_summary;`):**
```text
trip_id        trip_title            destination  trip_status  traveler_id        traveler_name  trip_budget  total_bookings  active_or_completed_bookings  booking_spend  total_trip_expense
trip-demo-001  Shimla Weekend        Shimla       planned      usr-traveler-demo  Aarav Mehta    18000        1               0                             1500           1500.00
trip-demo-002  Jaipur Heritage Walk  Jaipur       planned      usr-mira-demo      Mira Kapoor    24000        1               1                             2200           2200.00
trip-demo-003  Goa Coast Break       Goa          active       usr-rahul-demo     Rahul Verma    32000        1               1                             1800           1800.00
trip-demo-004  Kyoto Spring Visit    Kyoto        planned      usr-traveler-demo  Aarav Mehta    56000        1               0                             3600           3600.00
trip-demo-005  Manali Trail Days     Manali       planned      usr-mira-demo      Mira Kapoor    29000        1               1                             2800           2800.00
```

*(Existing view `vw_guide_booking_summary` is also preserved in `fee_db` for guide revenue reporting.)*

---

# 10. Stored Procedures and Their Outputs

### Stored Procedure 1: `create_trip`
Implemented in [dbms_objects.sql](file:///d:/WanderWise/abeon/wanderwise2.0/abeon/backend/src/dbms_objects.sql) with `IN`/`OUT` parameters, `IF-ELSE` validation, `DECLARE EXIT HANDLER FOR SQLEXCEPTION`, `START TRANSACTION`, `COMMIT`, and `ROLLBACK`.

**Execution:**
```sql
CALL create_trip(
  'trip-test-dbms', 'usr-traveler-demo', 'Test Ladakh Expedition', 'Leh',
  '2027-06-01', '2027-06-05', 'INR', 45000, 'planned',
  JSON_OBJECT('trip', JSON_OBJECT('id', 'trip-test-dbms', 'title', 'Test Ladakh Expedition'),
              'expenses', JSON_ARRAY(JSON_OBJECT('name', 'Flights', 'amount', 12000),
                                     JSON_OBJECT('name', 'Hotel', 'amount', 8000))),
  @msg
);
SELECT @msg AS create_trip_result;
```

**Observed Output:**
```text
create_trip_result
Trip saved successfully: trip-test-dbms
```

### Stored Procedure 2: `get_user_trips`
Retrieves all trips for a given `p_user_id` (or all trips when `NULL`) using `IF-ELSE`, `LEFT JOIN users`, and `calculate_trip_expense(t.id)`.

**Execution (`CALL get_user_trips('usr-traveler-demo');`):**
```text
id             user_id            traveler_name  title               destination  start_date  end_date    currency  budget  status   total_expense
trip-demo-001  usr-traveler-demo  Aarav Mehta    Shimla Weekend      Shimla       2027-01-15  2027-01-18  INR       18000   planned  1500.00
trip-demo-004  usr-traveler-demo  Aarav Mehta    Kyoto Spring Visit  Kyoto        2027-04-02  2027-04-07  INR       56000   planned  3600.00
```

---

# 11. Functions and Their Outputs

### Function: `calculate_trip_expense(p_trip_id VARCHAR(64))`
Extracts itinerary expenses from `trips.payload` via `JSON_TABLE` and adds all non-declined linked `bookings.total_price` for `p_trip_id`.

**Execution:**
```sql
SELECT id, title, calculate_trip_expense(id) AS calc_expense FROM trips;
```

**Observed Output:**
```text
id             title                 calc_expense
trip-demo-001  Shimla Weekend        1500.00
trip-demo-002  Jaipur Heritage Walk  2200.00
trip-demo-003  Goa Coast Break       1800.00
trip-demo-004  Kyoto Spring Visit    3600.00
trip-demo-005  Manali Trail Days     2800.00
```

On `trip-test-dbms` (with ₹12,000 + ₹8,000 itinerary expenses and a ₹3,500 confirmed booking):
- Before booking: `20000.00`
- After booking: `23500.00`

---

# 12. Triggers and Their Outputs

### Trigger 1: `before_booking_insert`
Validates `NEW.total_price >= 0`, normalizes `NEW.status` to `'pending'` if invalid/null, and verifies that `NEW.guide_id` belongs to an existing user with `role = 'guide'`.

**Invalid Input Test (`guide_id = 'usr-traveler-demo'`):**
```text
ERROR 1644 (45000) at line 1: Assigned guide_id must belong to a user with guide role
```

### Trigger 2: `before_trip_update`
Trims `title` and `destination`, rejects empty strings or `end_date < start_date`, and blocks status regression from `'completed'` back to `'planned'`.

**Valid Update Test (`UPDATE trips SET status = 'completed' WHERE id = 'trip-test-dbms';`):**
```text
id              status
trip-test-dbms  completed
```

---

# 13. Cursor Implementation and Output

### Cursor Procedure: `generate_user_trip_report(IN p_user_id VARCHAR(64))`
Declares `trip_cursor` over `trips` for `p_user_id`, uses `DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE`, iterates with `OPEN` / `LOOP` / `FETCH` / `CLOSE`, computes `calculate_trip_expense(v_trip_id)`, and classifies each trip using `IF-ELSE`.

**Execution (`CALL generate_user_trip_report('usr-traveler-demo');`):**
```text
trip_id        title               destination  status   budget  total_expense  budget_variance  budget_health
trip-demo-001  Shimla Weekend      Shimla       planned  18000   1500.00        16500.00         Within Budget
trip-demo-004  Kyoto Spring Visit  Kyoto        planned  56000   3600.00        52400.00         Within Budget
```

---

# 14. Exception Handling and Transaction Examples

### 1. Exception Handling (`create_trip` with `end_date < start_date`)
```sql
CALL create_trip('trip-bad-date', 'usr-traveler-demo', 'Bad Date Trip', 'Goa', '2027-06-10', '2027-06-05', 'INR', 10000, 'planned', JSON_OBJECT(), @msg);
```
**Observed Output:**
```text
ERROR 1644 (45000) at line 1: End date cannot be earlier than start date
```

### 2. Foreign Key Constraint Enforcement (`bookings.trip_id`)
```sql
INSERT INTO bookings (id, service_id, guide_id, traveler_id, trip_id, status, total_price, payload)
VALUES ('bk-bad-fk', 'svc-1', 'guide-agam-demo', 'usr-mira-demo', 'non-existent-trip', 'pending', 1000, JSON_OBJECT());
```
**Observed Output:**
```text
ERROR 1452 (23000) at line 1: Cannot add or update a child row: a foreign key constraint fails (`fee_db`.`bookings`, CONSTRAINT `fk_bookings_trip` FOREIGN KEY (`trip_id`) REFERENCES `trips` (`id`) ON DELETE SET NULL ON UPDATE CASCADE)
```

### 3. Explicit Transaction `ROLLBACK`
```sql
START TRANSACTION;
UPDATE trips SET budget = 99999 WHERE id = 'trip-demo-001';
ROLLBACK;
SELECT id, budget FROM trips WHERE id = 'trip-demo-001';
```
**Observed Output (budget remains `18000`):**
```text
id             budget
trip-demo-001  18000
```

---

# 15. Actual Execution Logs and Results

### Backend REST API Integration Verification (`http://localhost:3001`)
All endpoints were executed against the live MySQL 8.0.40 `fee_db` database:
```text
ABEON Backend API running on http://localhost:3001 (MySQL connected)
Health: {"status":"ok","service":"ABEON Backend API","timestamp":"2026-12-07T13:34:35.906Z","db":{"connected":true,"database":"fee_db","version":"8.0.40"},"cloudinaryConfigured":false,"hasUnsplashKey":false,"hasWeatherKey":false}
UserTripSummary count: 1
Cursor Report rows: 2
PUT Trip: {"ok":true,"id":"trip-api-test","message":"Trip saved successfully: trip-api-test"}
Trip Expense: {"tripId":"trip-api-test","totalExpense":1500}
POST Booking: {"ok":true,"id":"bk-api-test"}
PATCH Booking: {"ok":true,"id":"bk-api-test","status":"confirmed"}
Trip Expense After Booking: {"tripId":"trip-api-test","totalExpense":4000}
Cleanup complete.
```

### Frontend Production Build Verification
`npm run build` (`vite v8.4.1`) succeeded cleanly after wiring `servicesSlice.js` and `communitySlice.js` to `apiClient.js`:
```text
✓ 2470 modules transformed.
✓ built in 5.76s
```

---

# 16. Conclusion

The Abeon database (`fee_db`) now satisfies all requirements of the Chitkara University DBMS Project-Based Evaluation (24CSE0209). The existing five-table architecture was preserved and minimally extended with `bookings.trip_id` and `CHECK` constraints to achieve full 3NF referential integrity. All required views (`user_trip_summary`, `trip_booking_summary`), stored procedures (`create_trip`, `get_user_trips`), function (`calculate_trip_expense`), triggers (`before_booking_insert`, `before_trip_update`), and cursor procedure (`generate_user_trip_report`) are implemented, tested, and integrated into the Abeon Express API and React frontend.
