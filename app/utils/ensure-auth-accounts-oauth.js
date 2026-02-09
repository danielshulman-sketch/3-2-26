import { query } from './db';

let ensured = false;
let ensuringPromise = null;

export async function ensureAuthAccountsOAuthColumns() {
    if (ensured) {
        return;
    }

    if (ensuringPromise) {
        await ensuringPromise;
        return;
    }

    ensuringPromise = (async () => {
        await query(`
            CREATE TABLE IF NOT EXISTS auth_accounts (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                provider VARCHAR(50) NOT NULL,
                password_hash TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                UNIQUE(user_id, provider)
            )
        `);

        await query(`
            ALTER TABLE auth_accounts
            ADD COLUMN IF NOT EXISTS provider_user_id VARCHAR(255),
            ADD COLUMN IF NOT EXISTS credentials TEXT,
            ADD COLUMN IF NOT EXISTS access_token TEXT,
            ADD COLUMN IF NOT EXISTS refresh_token TEXT,
            ADD COLUMN IF NOT EXISTS token_expiry TIMESTAMPTZ
        `);

        await query(`
            CREATE INDEX IF NOT EXISTS idx_auth_accounts_provider_user
            ON auth_accounts(provider, provider_user_id)
        `);

        await query(`
            CREATE UNIQUE INDEX IF NOT EXISTS uq_auth_accounts_user_provider
            ON auth_accounts(user_id, provider)
        `);

        try {
            await query(`
                ALTER TABLE auth_accounts
                ALTER COLUMN password_hash DROP NOT NULL
            `);
        } catch {
            // Ignore if already nullable or column definition differs in older schemas.
        }

        ensured = true;
    })()
        .catch((error) => {
            console.error('Failed to ensure auth_accounts OAuth columns:', error);
            throw error;
        })
        .finally(() => {
            ensuringPromise = null;
        });

    await ensuringPromise;
}
