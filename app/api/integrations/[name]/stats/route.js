import { NextResponse } from 'next/server';
import { requireAuth } from '@/utils/auth';
import { query } from '@/utils/db';
import { decryptValue } from '@/lib/automation/encryption';
import { ensureIntegrationCredentialsTable } from '@/utils/ensure-integration-credentials';

// Import integrations
import { slackIntegration } from '@/lib/integrations/slack';
import { googleSheetsIntegration } from '@/lib/integrations/google-sheets';
import { notionIntegration } from '@/lib/integrations/notion';
import { airtableIntegration } from '@/lib/integrations/airtable';
import { stripeIntegration } from '@/lib/integrations/stripe';
import { emailIntegration } from '@/lib/integrations/email';
import { kartraIntegration } from '@/lib/integrations/kartra';
import { mailerliteIntegration } from '@/lib/integrations/mailerlite';
import { mailchimpIntegration } from '@/lib/integrations/mailchimp';

const INTEGRATIONS = {
    slack: slackIntegration,
    google_sheets: googleSheetsIntegration,
    notion: notionIntegration,
    airtable: airtableIntegration,
    stripe: stripeIntegration,
    email: emailIntegration,
    kartra: kartraIntegration,
    mailerlite: mailerliteIntegration,
    mailchimp: mailchimpIntegration
};

export async function GET(request, { params }) {
    try {
        const user = await requireAuth(request);
        const { name } = params;

        // Demo orgs get simulated stats
        if (user.is_demo) {
            const demoStats = {
                slack: { channels: 12, members: 34, messages_today: 156 },
                google_sheets: { spreadsheets: 8, rows_synced: 2430, last_sync: new Date().toISOString() },
                notion: { pages: 45, databases: 6, last_updated: new Date().toISOString() },
                airtable: { bases: 3, records: 892, last_sync: new Date().toISOString() },
                stripe: { customers: 127, revenue_this_month: '£4,280', transactions: 43 },
                email: { accounts: 2, emails_synced: 1847, unread: 23 },
                kartra: { leads: 312, campaigns: 8, conversions: 67 },
                mailerlite: { subscribers: 2150, campaigns_sent: 14, open_rate: '34.2%' },
                mailchimp: { subscribers: 1890, campaigns: 11, open_rate: '28.7%' },
                gmail: { emails_synced: 1234, labels: 15, unread: 18 },
                google_calendar: { calendars: 3, events_this_week: 12, upcoming: 5 },
                google_drive: { files: 234, shared: 45, recent: 12 },
            };
            return NextResponse.json({ stats: demoStats[name] || { status: 'connected', items: 42 } });
        }

        await ensureIntegrationCredentialsTable();

        // Get credentials for this integration
        const credResult = await query(
            'SELECT credentials FROM integration_credentials WHERE org_id = $1 AND integration_name = $2',
            [user.org_id, name]
        );

        if (credResult.rows.length === 0) {
            return NextResponse.json(
                { error: 'Integration not connected' },
                { status: 404 }
            );
        }

        // Get integration
        const integration = INTEGRATIONS[name];
        if (!integration) {
            return NextResponse.json(
                { error: 'Unknown integration' },
                { status: 404 }
            );
        }

        // Check if integration supports stats
        if (!integration.get_stats) {
            return NextResponse.json(
                { error: 'Statistics not available for this integration' },
                { status: 404 }
            );
        }

        // Decrypt credentials
        const encryptedCreds = credResult.rows[0].credentials;
        const credentials = JSON.parse(decryptValue(encryptedCreds));

        // Fetch stats
        const stats = await integration.get_stats(credentials);

        return NextResponse.json({ stats });

    } catch (error) {
        console.error('Integration stats error:', error);
        return NextResponse.json(
            { error: 'Failed to fetch integration statistics', details: error.message },
            { status: 500 }
        );
    }
}
