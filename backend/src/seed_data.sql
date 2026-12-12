-- ABEON Seed Data (ensures >= 10 rows in all 5 tables)
USE fee_db;

-- 1. USERS (adds 5 users -> total >= 11)
INSERT IGNORE INTO users (id, name, full_name, email, password_hash, role, avatar, handle, is_google_auth)
VALUES
  ('usr-kabir-demo', 'Kabir Singh', 'Kabir Singh', 'kabir.demo@gmail.com', 'seed0000000000000000000000000001:0000000000000000000000000000000000000000000000000000000000000001', 'traveler', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300', '@kabir', FALSE),
  ('usr-ananya-demo', 'Ananya Iyer', 'Ananya Iyer', 'ananya.demo@gmail.com', 'seed0000000000000000000000000002:0000000000000000000000000000000000000000000000000000000000000002', 'traveler', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300', '@ananya', FALSE),
  ('usr-dev-demo', 'Dev Malhotra', 'Dev Malhotra', 'dev.demo@gmail.com', 'seed0000000000000000000000000003:0000000000000000000000000000000000000000000000000000000000000003', 'traveler', 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=300', '@dev', TRUE),
  ('guide-rohan-demo', 'Rohan Joshi', 'Rohan Joshi', 'rohan.guide@gmail.com', 'seed0000000000000000000000000004:0000000000000000000000000000000000000000000000000000000000000004', 'guide', 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=300', '@rohan_guide', FALSE),
  ('guide-meera-demo', 'Meera Nair', 'Meera Nair', 'meera.guide@gmail.com', 'seed0000000000000000000000000005:0000000000000000000000000000000000000000000000000000000000000005', 'guide', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300', '@meera_guide', FALSE);

-- 2. TRIPS (adds 5 trips -> total = 10)
INSERT IGNORE INTO trips (id, user_id, title, destination, start_date, end_date, currency, budget, status, payload)
VALUES
  ('trip-demo-006', 'usr-kabir-demo', 'Udaipur Lakes & Palaces', 'Udaipur', '2027-06-10', '2027-06-14', 'INR', 35000, 'planned',
    JSON_OBJECT('trip', JSON_OBJECT('id', 'trip-demo-006', 'title', 'Udaipur Lakes & Palaces', 'destination', 'Udaipur', 'budget', 35000, 'status', 'planned'), 'expenses', JSON_ARRAY(JSON_OBJECT('name', 'Heritage Stay', 'amount', 12000), JSON_OBJECT('name', 'Boat Ride', 'amount', 1800)))),
  ('trip-demo-007', 'usr-ananya-demo', 'Rishikesh Yoga & Rafting', 'Rishikesh', '2027-07-03', '2027-07-06', 'INR', 16000, 'active',
    JSON_OBJECT('trip', JSON_OBJECT('id', 'trip-demo-007', 'title', 'Rishikesh Yoga & Rafting', 'destination', 'Rishikesh', 'budget', 16000, 'status', 'active'), 'expenses', JSON_ARRAY(JSON_OBJECT('name', 'Camp Stay', 'amount', 6500), JSON_OBJECT('name', 'Rafting Pass', 'amount', 2500)))),
  ('trip-demo-008', 'usr-dev-demo', 'Dubai Desert & Skyline', 'Dubai', '2027-08-12', '2027-08-17', 'INR', 95000, 'planned',
    JSON_OBJECT('trip', JSON_OBJECT('id', 'trip-demo-008', 'title', 'Dubai Desert & Skyline', 'destination', 'Dubai', 'budget', 95000, 'status', 'planned'), 'expenses', JSON_ARRAY(JSON_OBJECT('name', 'Flights', 'amount', 42000), JSON_OBJECT('name', 'Hotel', 'amount', 30000)))),
  ('trip-demo-009', 'usr-traveler-demo', 'Chandigarh Architecture Tour', 'Chandigarh', '2026-10-10', '2026-10-12', 'INR', 12000, 'completed',
    JSON_OBJECT('trip', JSON_OBJECT('id', 'trip-demo-009', 'title', 'Chandigarh Architecture Tour', 'destination', 'Chandigarh', 'budget', 12000, 'status', 'completed'), 'expenses', JSON_ARRAY(JSON_OBJECT('name', 'Train', 'amount', 2200), JSON_OBJECT('name', 'Museum & Dining', 'amount', 4100)))),
  ('trip-demo-010', 'usr-kabir-demo', 'Tokyo Neon & Shrines', 'Tokyo', '2027-09-01', '2027-09-07', 'INR', 110000, 'planned',
    JSON_OBJECT('trip', JSON_OBJECT('id', 'trip-demo-010', 'title', 'Tokyo Neon & Shrines', 'destination', 'Tokyo', 'budget', 110000, 'status', 'planned'), 'expenses', JSON_ARRAY(JSON_OBJECT('name', 'JR Pass', 'amount', 24000), JSON_OBJECT('name', 'Ryokan', 'amount', 38000))));

-- 3. BOOKINGS (adds 5 bookings -> total = 10; validated by before_booking_insert trigger)
INSERT IGNORE INTO bookings (id, service_id, guide_id, traveler_id, trip_id, status, booking_date, total_price, payload)
VALUES
  ('booking-demo-006', 'service-udaipur-palace', 'guide-rohan-demo', 'usr-kabir-demo', 'trip-demo-006', 'confirmed', '2027-06-11', 2400, JSON_OBJECT('id', 'booking-demo-006', 'serviceTitle', 'City Palace Sunset Walk')),
  ('booking-demo-007', 'service-rishikesh-raft', 'guide-meera-demo', 'usr-ananya-demo', 'trip-demo-007', 'confirmed', '2027-07-04', 3200, JSON_OBJECT('id', 'booking-demo-007', 'serviceTitle', 'Ganga Rapids & Cliff Jump')),
  ('booking-demo-008', 'service-dubai-safari', 'guide-rohan-demo', 'usr-dev-demo', 'trip-demo-008', 'pending', '2027-08-14', 5500, JSON_OBJECT('id', 'booking-demo-008', 'serviceTitle', 'Red Dunes Desert Safari')),
  ('booking-demo-009', 'service-chd-capitol', 'guide-agam-demo', 'usr-traveler-demo', 'trip-demo-009', 'completed', '2026-10-11', 1400, JSON_OBJECT('id', 'booking-demo-009', 'serviceTitle', 'Capitol Complex Guided Tour')),
  ('booking-demo-010', 'service-tokyo-food', 'guide-meera-demo', 'usr-kabir-demo', 'trip-demo-010', 'pending', '2027-09-03', 4800, JSON_OBJECT('id', 'booking-demo-010', 'serviceTitle', 'Tsukiji & Shinjuku Night Food Walk'));

-- 4. COMMUNITY_POSTS (adds 5 posts -> total = 10)
INSERT IGNORE INTO community_posts (id, author_id, author_name, city, category, title, body, helpful_count, payload)
VALUES
  ('post-demo-006', 'usr-kabir-demo', 'Kabir Singh', 'Udaipur', 'Local tip', 'Best sunset rooftop near Lake Pichola', 'Arrive 45 minutes before sunset for unobstructed views of Jag Mandir without crowds.', 14, JSON_OBJECT('id', 'post-demo-006', 'city', 'Udaipur')),
  ('post-demo-007', 'usr-ananya-demo', 'Ananya Iyer', 'Rishikesh', 'Safety', 'What to pack for monsoon river rafting', 'Bring quick-dry footwear with ankle straps and a waterproof phone pouch.', 9, JSON_OBJECT('id', 'post-demo-007', 'city', 'Rishikesh')),
  ('post-demo-008', 'usr-dev-demo', 'Dev Malhotra', 'Dubai', 'Budget', 'Use Nol Silver Card for Dubai Metro', 'Buying a Nol Silver card saves roughly 30% compared to single red paper tickets.', 19, JSON_OBJECT('id', 'post-demo-008', 'city', 'Dubai')),
  ('post-demo-009', 'guide-rohan-demo', 'Rohan Joshi', 'Chandigarh', 'Culture', 'Book Capitol Complex passes 48 hours early', 'Entry permits for Le Corbusier Capitol Complex require online ID verification in advance.', 11, JSON_OBJECT('id', 'post-demo-009', 'city', 'Chandigarh')),
  ('post-demo-010', 'guide-meera-demo', 'Meera Nair', 'Tokyo', 'Food', 'Cash-only ramen alleys in Omoide Yokocho', 'Most small 8-seat stalls still prefer cash or Suica IC cards over foreign credit cards.', 22, JSON_OBJECT('id', 'post-demo-010', 'city', 'Tokyo'));

-- 5. CHAT_MESSAGES (adds 5 messages -> total = 10; validated by trg_chat_messages_validate trigger)
INSERT INTO chat_messages (thread_id, sender_id, sender_role, body)
VALUES
  ('thread-demo-004', 'usr-kabir-demo', 'traveler', 'Hi Rohan, can we start the Udaipur palace walk at 4 PM?'),
  ('thread-demo-004', 'guide-rohan-demo', 'guide', 'Yes, 4 PM gives us great golden hour light at Lake Pichola.'),
  ('thread-demo-005', 'usr-ananya-demo', 'traveler', 'Are life jackets and helmets included in the Rishikesh rafting booking?'),
  ('thread-demo-005', 'guide-meera-demo', 'guide', 'All certified safety gear and dry bags are included in the price.'),
  ('thread-demo-006', 'usr-dev-demo', 'traveler', 'What pickup time works best for the Dubai desert safari?');
