import { query } from './db';

let ensured = false;
let ensuringPromise = null;

export async function ensureDemoLeadsTable() {
    if (ensured) return;
    if (ensuringPromise) {
        await ensuringPromise;
        return;
    }

    ensuringPromise = (async () => {
        await query(`
            CREATE TABLE IF NOT EXISTS demo_leads (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID REFERENCES users(id) ON DELETE SET NULL,
                org_id UUID REFERENCES organisations(id) ON DELETE SET NULL,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                marketing_opt_in BOOLEAN NOT NULL DEFAULT false,
                source TEXT NOT NULL DEFAULT 'demo_form',
                ip_address VARCHAR(45),
                user_agent TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `);

        await query(`
            CREATE INDEX IF NOT EXISTS idx_demo_leads_created_at
            ON demo_leads(created_at DESC)
        `);

        await query(`
            CREATE INDEX IF NOT EXISTS idx_demo_leads_email
            ON demo_leads(email)
        `);

        ensured = true;
    })()
        .catch((error) => {
            console.error('Failed to ensure demo_leads table:', error);
            throw error;
        })
        .finally(() => {
            ensuringPromise = null;
        });

    await ensuringPromise;
}
