-- Phase 2 Marketing Compliance (UUID schema variant)
-- Use this when users.id is UUID.

CREATE TABLE IF NOT EXISTS marketing_consents (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    consent_type VARCHAR(50) NOT NULL,
    consented BOOLEAN NOT NULL,
    consented_at TIMESTAMP NOT NULL,
    consent_source VARCHAR(100) NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_user_consent UNIQUE(user_id, consent_type)
);

CREATE INDEX IF NOT EXISTS idx_marketing_consents_user ON marketing_consents(user_id);

ALTER TABLE marketing_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS block_non_superuser_access ON marketing_consents;
CREATE POLICY block_non_superuser_access ON marketing_consents
    FOR ALL USING (current_user = 'postgres');

CREATE TABLE IF NOT EXISTS unsubscribe_tokens (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(64) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_unsubscribe_tokens_user ON unsubscribe_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_unsubscribe_tokens_token ON unsubscribe_tokens(token);

ALTER TABLE unsubscribe_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS block_non_superuser_access ON unsubscribe_tokens;
CREATE POLICY block_non_superuser_access ON unsubscribe_tokens
    FOR ALL USING (current_user = 'postgres');
