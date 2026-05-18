require("dotenv").config();
const bcrypt = require("bcryptjs");
const db = require("../src/config/db");

async function main() {
  const [name, email, password] = process.argv.slice(2);
  if (!name || !email || !password) {
    throw new Error('Usage: node scripts/create-admin.js "Name" email@example.com password');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await db.execute(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES (?, ?, ?, 'ADMIN')
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       password_hash = VALUES(password_hash),
       role = VALUES(role)`,
    [name, email, passwordHash],
  );
  console.log(`Admin ready: ${email}`);
  await db.end();
}

main().catch(async (error) => {
  console.error(error.message);
  await db.end();
  process.exitCode = 1;
});
