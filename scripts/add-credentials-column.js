const { Pool } = require('pg');

// Hardcoded from .env.local verification
const connectionString = 'postgresql://postgres.ywcqavarzxcgcoptwfkv:Dcdefe367e4e4%21@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';

const pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    console.log('--- Adding credentials column to auth_accounts ---');
    try {
        console.log('Running ALTER TABLE...');
        await pool.query(`
            ALTER TABLE auth_accounts 
            ADD COLUMN IF NOT EXISTS credentials TEXT;
        `);
        console.log('✅ Successfully added credentials column!');

        // Verify
        const res = await pool.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'auth_accounts' 
            AND column_name = 'credentials';
        `);

        if (res.rows.length > 0) {
            console.log('Verification: Column exists.');
        } else {
            console.error('Verification FAILED: Column not found.');
        }

    } catch (err) {
        console.error('!!! ERROR !!!');
        console.error(err);
    } finally {
        await pool.end();
    }
}

run();
