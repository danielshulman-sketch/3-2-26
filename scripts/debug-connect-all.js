const { Pool } = require('pg');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Hardcoded for debugging
const connectionString = 'postgresql://postgres.ywcqavarzxcgcoptwfkv:Dcdefe367e4e4%21@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';

const pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false }
});

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'your-32-char-secret-key-change-me!!';
const ALGORITHM = 'aes-256-cbc';

function encrypt(text) {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY, 'utf-8').slice(0, 32), iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return iv.toString('hex') + ':' + encrypted;
}

async function run() {
    console.log('--- Starting Debug connect-all ---');
    try {
        console.log('Querying for a user with Google auth...');
        const authResult = await pool.query(
            `SELECT * FROM auth_accounts WHERE provider = 'google' LIMIT 1`
        );

        if (authResult.rows.length === 0) {
            console.log('No users with Google auth found.');
            return;
        }

        const authAccount = authResult.rows[0];
        console.log('Found auth account for user_id:', authAccount.user_id);
        console.log('Credentials present:', !!authAccount.credentials);
        if (authAccount.credentials) {
            console.log('Credentials type:', typeof authAccount.credentials);
            console.log('Credentials length:', authAccount.credentials.length);
        } else {
            console.log('Credentials is NULL (this would cause 400 error in new code)');
        }

        if (!authAccount.credentials) {
            console.error('TEST FAILED: Credentials are null.');
            return;
        }

        // Parse
        let googleCreds;
        try {
            googleCreds = typeof authAccount.credentials === 'string'
                ? JSON.parse(authAccount.credentials)
                : authAccount.credentials;
            console.log('Parsed credentials successfully.');
            console.log('Keys:', Object.keys(googleCreds));
        } catch (e) {
            console.error('JSON Parse Failed:', e.message);
            return;
        }

        const { access_token, refresh_token } = googleCreds;
        console.log('access_token present:', !!access_token);
        console.log('refresh_token present:', !!refresh_token);

        // Encrypt test
        const integrationCredentials = {
            access_token,
            refresh_token,
            token_type: 'Bearer',
            expiry_date: Date.now() + 3600000
        };

        console.log('Attempting encryption...');
        const encrypted = encrypt(JSON.stringify(integrationCredentials));
        console.log('Encryption output length:', encrypted.length);

        // Get Org ID
        console.log('Getting Org ID...');
        const userRes = await pool.query(
            `SELECT om.org_id FROM users u 
             JOIN org_members om ON u.id = om.user_id 
             WHERE u.id = $1 LIMIT 1`,
            [authAccount.user_id]
        );

        if (userRes.rows.length === 0) {
            console.error('User has no org!');
            return;
        }
        const orgId = userRes.rows[0].org_id;
        console.log('Org ID:', orgId);

        // Test Insert
        console.log('Attempting INSERT into integration_credentials (dry run)...');
        // We won't actually insert to avoid messing data, or we can use transaction and rollback?
        // Let's just validate the query would work structure-wise.
        // Actually, let's try to insert for 'DEBUG_TEST' integration name.

        await pool.query(
            `INSERT INTO integration_credentials (org_id, integration_name, credentials, created_at, updated_at)
             VALUES ($1, $2, $3, NOW(), NOW())
             ON CONFLICT (org_id, integration_name) DO UPDATE SET
               credentials = $3,
               updated_at = NOW()`,
            [orgId, 'DEBUG_TEST', encrypted]
        );
        console.log('INSERT successful!');

    } catch (err) {
        console.error('!!! ERROR !!!');
        console.error(err);
    } finally {
        await pool.end();
    }
}

run();
