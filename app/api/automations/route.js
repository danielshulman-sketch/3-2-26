import { NextResponse } from 'next/server';
import { query } from '@/utils/db';
import { requireAuth } from '@/utils/auth';
import { ensureAutomationTables } from '@/utils/ensure-automation-tables';

// Get all automations for organization
export async function GET(request) {
    try {
        const user = await requireAuth(request);

        // Demo orgs get pre-built sample automations
        if (user.is_demo) {
            const demoAutomations = [
                {
                    id: 'demo-1',
                    name: 'New Lead → Slack Notification',
                    description: 'When a new lead signs up via the website, post a notification to the #sales channel in Slack with their details.',
                    trigger_type: 'webhook',
                    trigger_config: JSON.stringify({ event: 'new_lead', source: 'website_form' }),
                    steps: JSON.stringify([
                        { type: 'filter', config: { field: 'email', condition: 'not_empty' } },
                        { type: 'slack', config: { channel: '#sales', message: 'New lead: {{name}} ({{email}})' } }
                    ]),
                    is_active: true,
                    created_at: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
                    updated_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
                },
                {
                    id: 'demo-2',
                    name: 'Email Follow-Up Sequence',
                    description: 'Automatically send a 3-part follow-up email sequence to new contacts after they are added to the CRM.',
                    trigger_type: 'schedule',
                    trigger_config: JSON.stringify({ interval: 'daily', time: '09:00' }),
                    steps: JSON.stringify([
                        { type: 'email', config: { template: 'welcome', delay: '0d' } },
                        { type: 'delay', config: { duration: '2d' } },
                        { type: 'email', config: { template: 'follow_up_1', delay: '2d' } },
                        { type: 'delay', config: { duration: '3d' } },
                        { type: 'email', config: { template: 'follow_up_2', delay: '5d' } }
                    ]),
                    is_active: true,
                    created_at: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString(),
                    updated_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
                },
                {
                    id: 'demo-3',
                    name: 'Stripe Payment → Google Sheets',
                    description: 'Log every successful Stripe payment to a Google Sheets spreadsheet for accounting and reconciliation.',
                    trigger_type: 'webhook',
                    trigger_config: JSON.stringify({ event: 'payment.succeeded', source: 'stripe' }),
                    steps: JSON.stringify([
                        { type: 'transform', config: { fields: ['amount', 'customer_email', 'date'] } },
                        { type: 'google_sheets', config: { spreadsheet: 'Payments Log', sheet: 'Sheet1' } }
                    ]),
                    is_active: true,
                    created_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
                    updated_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
                },
                {
                    id: 'demo-4',
                    name: 'Daily Team Digest',
                    description: 'Send a daily summary of completed tasks, new leads, and key metrics to the team via email every morning.',
                    trigger_type: 'schedule',
                    trigger_config: JSON.stringify({ interval: 'daily', time: '08:00' }),
                    steps: JSON.stringify([
                        { type: 'aggregate', config: { sources: ['tasks', 'leads', 'metrics'] } },
                        { type: 'email', config: { to: 'team@company.com', template: 'daily_digest' } },
                        { type: 'slack', config: { channel: '#general', message: 'Daily digest sent ✅' } }
                    ]),
                    is_active: false,
                    created_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
                    updated_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
                },
                {
                    id: 'demo-5',
                    name: 'Client Onboarding Workflow',
                    description: 'When a new client is added to Notion, create a project in Airtable, send a welcome email, and notify the team.',
                    trigger_type: 'webhook',
                    trigger_config: JSON.stringify({ event: 'page_created', source: 'notion' }),
                    steps: JSON.stringify([
                        { type: 'notion', config: { action: 'read_page', database: 'Clients' } },
                        { type: 'airtable', config: { action: 'create_record', base: 'Projects', table: 'Active' } },
                        { type: 'email', config: { template: 'client_welcome', to: '{{client_email}}' } },
                        { type: 'slack', config: { channel: '#onboarding', message: 'New client: {{client_name}}' } }
                    ]),
                    is_active: true,
                    created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
                    updated_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
                },
            ];
            return NextResponse.json({ automations: demoAutomations });
        }

        await ensureAutomationTables();

        const result = await query(
            `SELECT 
                id, name, description, trigger_type, trigger_config, 
                steps, is_active, created_at, updated_at
             FROM workflow_definitions
             WHERE org_id = $1
             ORDER BY updated_at DESC`,
            [user.org_id]
        );

        return NextResponse.json({ automations: result.rows });
    } catch (error) {
        console.error('Get automations error:', error);
        if (error.message === 'Unauthorized') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        return NextResponse.json(
            { error: error.message || 'Failed to fetch automations' },
            { status: 500 }
        );
    }
}

// Create new automation
export async function POST(request) {
    try {
        const user = await requireAuth(request);
        await ensureAutomationTables();
        const { name, description, triggerType, triggerConfig, steps } = await request.json();

        if (!name || !triggerType) {
            return NextResponse.json(
                { error: 'Name and trigger type are required' },
                { status: 400 }
            );
        }

        const result = await query(
            `INSERT INTO workflow_definitions 
             (org_id, name, description, trigger_type, trigger_config, steps)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING id, name, description, trigger_type, trigger_config, 
                       steps, is_active, created_at, updated_at`,
            [
                user.org_id,
                name,
                description || null,
                triggerType,
                JSON.stringify(triggerConfig || {}),
                JSON.stringify(steps || [])
            ]
        );

        return NextResponse.json({
            success: true,
            automation: result.rows[0]
        });
    } catch (error) {
        console.error('Create automation error:', error);
        if (error.message === 'Unauthorized') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        return NextResponse.json(
            { error: error.message || 'Failed to create automation' },
            { status: 500 }
        );
    }
}
