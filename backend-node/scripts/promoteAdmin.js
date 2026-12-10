const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const db = require('../config/db');

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error('Usage: node scripts/promoteAdmin.js <user-email>');
    process.exit(1);
  }
  const [result] = await db.pool.execute(
    "UPDATE users SET role = 'ADMIN' WHERE email = ?",
    [email.trim().toLowerCase()]
  );
  if (result.affectedRows === 0) {
    console.error(`No user found with email: ${email}`);
    process.exit(1);
  }
  console.log(`Promoted ${email} to ADMIN.`);
  await db.pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
