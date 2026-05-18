USE flood_monitoring;

INSERT INTO users (name, email, password_hash, role)
VALUES (
  'MDRRMO Administrator',
  'admin',
  SHA2('admin123', 256),
  'ADMIN'
)
ON DUPLICATE KEY UPDATE email = VALUES(email);
