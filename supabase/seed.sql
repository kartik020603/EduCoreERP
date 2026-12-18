-- EduCore ERP - Pilot Institution & Demo Tenants Seed Data
-- Seed file: supabase/seed.sql

-- 1. Subscription Plans
INSERT INTO subscription_plans (id, name, price_monthly_paise, price_annual_paise, student_limit, staff_limit, storage_mb, features)
VALUES
('00000000-0000-0000-0000-000000000001', 'Starter', 49900, 499000, 250, 15, 2048, '{"attendance": true, "fees": true, "exams": false, "timetable": false}'),
('00000000-0000-0000-0000-000000000002', 'Standard', 99900, 999000, 750, 40, 5120, '{"attendance": true, "fees": true, "exams": true, "timetable": true}'),
('00000000-0000-0000-0000-000000000003', 'Professional', 199900, 1999000, 2000, 100, 15360, '{"attendance": true, "fees": true, "exams": true, "timetable": true, "report_cards": true, "portals": true}'),
('00000000-0000-0000-0000-000000000004', 'Enterprise', 499900, 4999000, 10000, 500, 51200, '{"attendance": true, "fees": true, "exams": true, "timetable": true, "report_cards": true, "portals": true, "api_access": true}')
ON CONFLICT (id) DO NOTHING;

-- 2. Institutions
-- Pilot 1: KIMT (Kartike Institute of Management and Technology)
INSERT INTO institutions (id, slug, name, legal_name, institution_type, affiliation_board, registration_number, contact_email, contact_phone, address_line1, city, state, postal_code, is_active)
VALUES
('11111111-1111-1111-1111-111111111111', 'kimt', 'KIMT - Kartike Institute of Management and Technology', 'Kartike Educational Society', 'COLLEGE', 'UP Board / AICTE', 'REG-UP-2018-8842', 'admin@kimt.edu.in', '+91 98765 43210', 'Plot 14, Knowledge Park III', 'Greater Noida', 'Uttar Pradesh', '201310', true),
('22222222-2222-2222-2222-222222222222', 'dpc', 'Delhi Public Collegiate', 'Delhi Public Collegiate Foundation', 'SCHOOL', 'CBSE', 'CBSE-AFF-213098', 'admin@dpc.edu.in', '+91 98123 45678', 'Sector 21C', 'Faridabad', 'Haryana', '121001', true),
('33333333-3333-3333-3333-333333333333', 'pinnacle', 'Pinnacle IIT & Medical Academy', 'Pinnacle Tutorials Pvt Ltd', 'COACHING', 'NONE', 'COACH-DL-2021', 'info@pinnacle.in', '+91 99999 12345', 'B-14 Kalu Sarai', 'New Delhi', 'Delhi', '110016', true)
ON CONFLICT (id) DO NOTHING;

-- 3. Institution Settings
INSERT INTO institution_settings (institution_id, currency, currency_symbol, receipt_prefix, receipt_next_number, admission_number_prefix, admission_next_number, primary_color)
VALUES
('11111111-1111-1111-1111-111111111111', 'INR', '₹', 'KIMT', 1045, 'ADM26', 1249, '#1e40af'),
('22222222-2222-2222-2222-222222222222', 'INR', '₹', 'DPC', 2001, 'DPC26', 2451, '#059669'),
('33333333-3333-3333-3333-333333333333', 'INR', '₹', 'PIN', 501, 'PIN26', 891, '#d97706')
ON CONFLICT (institution_id) DO NOTHING;

-- 4. Institution Subscriptions
INSERT INTO institution_subscriptions (institution_id, plan_id, billing_cycle, current_period_start, current_period_end, status)
VALUES
('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000003', 'MONTHLY', CURRENT_DATE - INTERVAL '15 days', CURRENT_DATE + INTERVAL '15 days', 'ACTIVE'),
('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000003', 'ANNUAL', CURRENT_DATE - INTERVAL '60 days', CURRENT_DATE + INTERVAL '305 days', 'ACTIVE'),
('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000002', 'MONTHLY', CURRENT_DATE - INTERVAL '10 days', CURRENT_DATE + INTERVAL '20 days', 'ACTIVE')
ON CONFLICT DO NOTHING;

-- 5. Academic Sessions for KIMT
INSERT INTO academic_sessions (id, institution_id, name, start_date, end_date, is_current)
VALUES
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', '2026-2027', '2026-04-01', '2027-03-31', true),
('aaaaaaaa-aaaa-aaaa-aaaa-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', '2025-2026', '2025-04-01', '2026-03-31', false)
ON CONFLICT (id) DO NOTHING;

-- 6. Classes & Courses for KIMT
INSERT INTO classes (id, institution_id, name, display_order)
VALUES
('c1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'BCA 1st Year', 1),
('c2222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'BCA 2nd Year', 2),
('c3333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'BCA 3rd Year', 3),
('c4444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', 'BBA 1st Year', 4),
('c5555555-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111', 'Class 11 Science', 5),
('c6666666-6666-6666-6666-666666666666', '11111111-1111-1111-1111-111111111111', 'Class 12 Science', 6)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sections (id, institution_id, class_id, name, room_number, capacity)
VALUES
('s1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'c3333333-3333-3333-3333-333333333333', 'Section A', 'LT-101', 60),
('s2222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'c3333333-3333-3333-3333-333333333333', 'Section B', 'LT-102', 60),
('s3333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'c6666666-6666-6666-6666-666666666666', 'Section A', 'Room 204', 45)
ON CONFLICT (id) DO NOTHING;

-- 7. Fee Heads for KIMT
INSERT INTO fee_heads (id, institution_id, name, code, is_recurring, frequency)
VALUES
('f1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Tuition Fee', 'TUI', true, 'QUARTERLY'),
('f2222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Admission Fee', 'ADM', false, 'ONE_TIME'),
('f3333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'Computer Lab & Internet Fee', 'LAB', true, 'QUARTERLY'),
('f4444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', 'Examination Fee', 'EXM', true, 'HALF_YEARLY'),
('f5555555-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111', 'Library & Development Fee', 'LIB', true, 'ANNUAL')
ON CONFLICT (id) DO NOTHING;

-- Fee Structure: BCA 3rd Year (Total: ₹45,000 / year = 4500000 paise)
INSERT INTO fee_structures (id, institution_id, academic_session_id, name, class_id, total_amount_paise)
VALUES
('fs111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'BCA Final Year Standard Fee Structure 2026-27', 'c3333333-3333-3333-3333-333333333333', 4500000)
ON CONFLICT (id) DO NOTHING;
