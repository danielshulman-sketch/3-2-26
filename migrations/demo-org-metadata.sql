-- Demo Organization Metadata
-- Adds flags so trial/demo workspaces can be identified and managed separately.

ALTER TABLE organisations
    ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS demo_seeded_at TIMESTAMP NULL,
    ADD COLUMN IF NOT EXISTS demo_expires_at TIMESTAMP NULL;

CREATE INDEX IF NOT EXISTS idx_organisations_is_demo
    ON organisations (is_demo);

CREATE INDEX IF NOT EXISTS idx_organisations_demo_expires_at
    ON organisations (demo_expires_at)
    WHERE demo_expires_at IS NOT NULL;
