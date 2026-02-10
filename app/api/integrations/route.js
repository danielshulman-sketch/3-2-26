import { NextResponse } from 'next/server';
import { requireAuth } from '@/utils/auth';
import { getAllIntegrations, supportsOAuth } from '../../lib/integrations/index';
import { query } from '@/utils/db';
import { ensureIntegrationCredentialsTable } from '@/utils/ensure-integration-credentials';
import { ensureOAuthClientCredentialsTable } from '@/utils/ensure-oauth-client-credentials';
import { decryptValue } from '@/lib/automation/encryption';

export async function GET(request) {
    try {
        const user = await requireAuth(request);
        await ensureIntegrationCredentialsTable();
        await ensureOAuthClientCredentialsTable();

        // Get all integrations
        const integrations = getAllIntegrations();

        // Demo orgs get all integrations shown as connected with fake data
        if (user.is_demo) {
            const demoDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(); // 7 days ago
            const demoIntegrations = integrations.map(integration => ({
                ...integration,
                connected: true,
                connectedAt: demoDate,
                updatedAt: new Date().toISOString(),
                oauthReady: true,
                isDemo: true,
            }));
            return NextResponse.json({ integrations: demoIntegrations, isDemo: true });
        }

        // Get connected integrations for this org
        // Get connected integrations for this org
        let connectedMap = {};
        try {
            const connected = await query(
                `SELECT integration_name, created_at, updated_at 
                 FROM integration_credentials 
                 WHERE org_id = $1`,
                [user.org_id]
            );

            connected.rows.forEach(row => {
                connectedMap[row.integration_name] = {
                    connected: true,
                    connectedAt: row.created_at,
                    updatedAt: row.updated_at
                };
            });
        } catch (dbError) {
            console.error('Failed to fetch connection status:', dbError);
            // Continue without connection status
        }

        // Load stored OAuth client credentials for this org
        let oauthConfigMap = {};
        try {
            const oauthResult = await query(
                `SELECT integration_name, client_id, client_secret
                 FROM oauth_client_credentials
                 WHERE org_id = $1`,
                [user.org_id]
            );
            oauthResult.rows.forEach((row) => {
                try {
                    const clientId = decryptValue(row.client_id);
                    const clientSecret = decryptValue(row.client_secret);
                    oauthConfigMap[row.integration_name] = {
                        clientId,
                        clientSecret,
                    };
                } catch (error) {
                    oauthConfigMap[row.integration_name] = {};
                }
            });
        } catch (dbError) {
            console.error('Failed to fetch OAuth config:', dbError);
        }

        // Merge connection status and OAuth readiness
        const integrationsWithStatus = integrations.map((integration) => {
            let oauthReady = true;
            if (supportsOAuth(integration)) {
                const prefix = integration.id.toUpperCase();
                const storedClientId = oauthConfigMap[integration.id]?.clientId;
                const storedClientSecret = oauthConfigMap[integration.id]?.clientSecret;
                const clientId = storedClientId || process.env[`${prefix}_CLIENT_ID`];
                const clientSecret = storedClientSecret || process.env[`${prefix}_CLIENT_SECRET`];
                oauthReady = Boolean(clientId && clientSecret);
            }

            return {
                ...integration,
                ...connectedMap[integration.id],
                connected: !!connectedMap[integration.id],
                oauthReady,
            };
        });

        return NextResponse.json({ integrations: integrationsWithStatus });
    } catch (error) {
        console.error('Get integrations error:', error);
        if (error.message === 'Unauthorized') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        return NextResponse.json(
            { error: error.message || 'Failed to fetch integrations' },
            { status: 500 }
        );
    }
}
