require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

(async () => {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  try {
    await pool.query(`
      ALTER TABLE auth_accounts
      ADD COLUMN IF NOT EXISTS provider_user_id VARCHAR(255),
      ADD COLUMN IF NOT EXISTS credentials TEXT,
      ADD COLUMN IF NOT EXISTS access_token TEXT,
      ADD COLUMN IF NOT EXISTS refresh_token TEXT,
      ADD COLUMN IF NOT EXISTS token_expiry TIMESTAMPTZ;
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_auth_accounts_provider_user
      ON auth_accounts(provider, provider_user_id);
    `);

    const result = await pool.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'auth_accounts'
        AND column_name IN ('provider_user_id', 'credentials', 'access_token', 'refresh_token', 'token_expiry')
      ORDER BY column_name;
    `);

    console.log('columns:', result.rows.map((row) => row.column_name).join(','));
    console.log('done');
  } catch (error) {
    console.error('migration failed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
