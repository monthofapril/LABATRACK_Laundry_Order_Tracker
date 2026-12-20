-- Drop tables in reverse order of dependencies
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS status_logs;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS services;
DROP TABLE IF EXISTS users;

-- 1. Users table (all login accounts)
CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    full_name VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'staff', 'customer', 'user') NOT NULL DEFAULT 'staff',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Services table (Laundry service types & pricing per kg)
CREATE TABLE services (
    service_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    price_per_kg DECIMAL(10,2) NOT NULL,
    min_kg DECIMAL(5,2) NOT NULL DEFAULT 1.00,
    status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Orders table (Main laundry order intake & tracking)
CREATE TABLE orders (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    claim_code VARCHAR(20) NOT NULL UNIQUE,
    customer_name VARCHAR(100) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    user_id INT NOT NULL,      -- staff/admin who recorded the order
    customer_id INT NULL,      -- account that owns the order
    service_id INT NOT NULL,
    weight_kg DECIMAL(5,2) NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    status ENUM('received', 'washing', 'drying', 'folding', 'ready', 'claimed', 'cancelled') NOT NULL DEFAULT 'received',
    payment_status ENUM('unpaid', 'paid') NOT NULL DEFAULT 'unpaid',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    claimed_at DATETIME NULL,
    FOREIGN KEY (service_id) REFERENCES services(service_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (customer_id) REFERENCES users(user_id),
    INDEX (status, claim_code)
);

-- 4. Status Logs table (Audit trail of order progress)
CREATE TABLE status_logs (
    status_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    old_status VARCHAR(20) NULL,
    new_status VARCHAR(20) NOT NULL,
    user_id INT NOT NULL,      -- who changed the status
    remarks VARCHAR(255) NULL,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

-- 5. Sessions table (remembers who is logged in)
CREATE TABLE sessions (
    session_id VARCHAR(128) PRIMARY KEY,
    data TEXT NOT NULL,
    expires_at INT NOT NULL
);

-- SEED DATA FOR POSTMAN TESTING

-- Users (passwords: admin = password123, customer = customer123, user = user123)
INSERT INTO users (username, full_name, password_hash, role) VALUES
('admin', 'April Guilot (Admin)', '$2y$10$CQSu5G4VzTWiUvzkSPuUPuFZLutcrorONR27JUd9Qt9xVp.wnEO9q', 'admin'),
('customer', 'Amber Bautista (Customer)', '$2y$10$48DMRQVZwuTJnwRKLeOrUeg9AxzKRpEWAx155Ke6UN9K4UAQPkVOO', 'customer'),
('user', 'Benedict Sy (User)', '$2y$10$umfJaTzTDOYwJ9oBaIXroexB1v0sjUhx470Qa6mWEGa1Qhjij9cc6', 'user');

-- Services (Includes an 'inactive' service to test rule failure when creating orders)
INSERT INTO services (name, price_per_kg, min_kg, status) VALUES
('Wash, Dry & Fold', 35.00, 3.00, 'active'),
('Wash & Dry Only', 25.00, 3.00, 'active'),
('Comforter / Heavy Wash', 55.00, 2.00, 'active'),
('Dry Cleaning (Seasonal)', 120.00, 1.00, 'inactive');

-- Orders (Designed to PASS and FAIL rules in Postman)
-- Order 1: 'ready' & 'paid' -> Should PASS when claimed
-- Order 2: 'washing' & 'unpaid' -> Should FAIL if staff tries to mark as 'claimed' before 'ready' or 'paid'
-- Order 3: 'claimed' & 'paid' -> Should FAIL if someone tries to claim it a second time
-- Order 4: 'received' & 'unpaid' -> Ready to test normal status progression (received -> washing)
INSERT INTO orders (claim_code, customer_name, customer_phone, service_id, weight_kg, total_amount, status, payment_status, user_id, claimed_at) VALUES
('LBT-1001', 'Bianca Guerero', '09171234567', 1, 5.00, 175.00, 'ready', 'paid', 2, NULL),
('LBT-1002', 'Diane Gimenez', '09182345678', 2, 4.00, 100.00, 'washing', 'unpaid', 2, NULL),
('LBT-1003', 'Matteo Perez', '09193456789', 3, 3.00, 165.00, 'claimed', 'paid', 3, NOW()),
('LBT-1004', 'Miguel Tan', '09204567890', 1, 6.00, 210.00, 'received', 'unpaid', 2, NULL);

-- Initial Status Logs matching the seeded orders
INSERT INTO status_logs (order_id, old_status, new_status, user_id, remarks) VALUES
(1, NULL, 'received', 2, 'Initial intake'),
(1, 'received', 'ready', 2, 'Wash and fold completed'),
(2, NULL, 'received', 2, 'Initial intake'),
(2, 'received', 'washing', 2, 'Loaded into washer #2'),
(3, NULL, 'received', 3, 'Initial intake'),
(3, 'ready', 'claimed', 3, 'Picked up by customer'),
(4, NULL, 'received', 2, 'Initial intake');

-- Link two sample orders to the customer account
UPDATE orders SET customer_id = 2 WHERE claim_code IN ('LBT-1001', 'LBT-1002');