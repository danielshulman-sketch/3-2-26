require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

(async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  try {
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_auth_accounts_user_provider
      ON auth_accounts(user_id, provider);
    `);

    const check = await pool.query(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE tablename = 'auth_accounts'
        AND indexname = 'uq_auth_accounts_user_provider';
    `);

    console.log('index_created:', check.rows.length === 1);
    console.log('index_name:', check.rows[0]?.indexname || null);
  } catch (e) {
    console.error('failed:', e.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
