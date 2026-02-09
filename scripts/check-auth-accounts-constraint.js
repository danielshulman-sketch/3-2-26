require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

(async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  try {
    const dupes = await pool.query(`
      SELECT user_id, provider, COUNT(*)::int AS c
      FROM auth_accounts
      GROUP BY user_id, provider
      HAVING COUNT(*) > 1
      ORDER BY c DESC
      LIMIT 20;
    `);
    console.log('duplicate_groups:', dupes.rows.length);

    const uniqueCheck = await pool.query(`
      SELECT i.relname AS index_name, ix.indisunique AS is_unique,
             pg_get_indexdef(ix.indexrelid) AS def
      FROM pg_class t
      JOIN pg_index ix ON t.oid = ix.indrelid
      JOIN pg_class i ON i.oid = ix.indexrelid
      WHERE t.relname = 'auth_accounts';
    `);

    const hasTargetUnique = uniqueCheck.rows.some(r =>
      r.is_unique && /\(user_id, provider\)/.test(r.def)
    );

    console.log('has_unique_user_provider:', hasTargetUnique);
    if (dupes.rows.length) {
      console.log('sample_duplicates:', JSON.stringify(dupes.rows.slice(0,5), null, 2));
    }
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
