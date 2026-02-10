import { NextResponse } from 'next/server';
import { query } from '@/utils/db';
import { requireAuth } from '@/utils/auth';
import { ensureAutomationTables } from '@/utils/ensure-automation-tables';

// List all runs for the organization, optionally filtered by automation id
export async function GET(request) {
    try {
        const user = await requireAuth(request);

        // Demo orgs get simulated run history
        if (user.is_demo) {
            const demoRuns = [
                { id: 'run-1', status: 'completed', started_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), completed_at: new Date(Date.now() - 2 * 60 * 60 * 1000 + 3200).toISOString(), error_message: null, workflow_name: 'New Lead → Slack Notification' },
                { id: 'run-2', status: 'completed', started_at: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(), completed_at: new Date(Date.now() - 5 * 60 * 60 * 1000 + 8400).toISOString(), error_message: null, workflow_name: 'Stripe Payment → Google Sheets' },
                { id: 'run-3', status: 'failed', started_at: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(), completed_at: new Date(Date.now() - 8 * 60 * 60 * 1000 + 1200).toISOString(), error_message: 'Slack channel #sales not found', workflow_name: 'New Lead → Slack Notification' },
                { id: 'run-4', status: 'completed', started_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), completed_at: new Date(Date.now() - 24 * 60 * 60 * 1000 + 15000).toISOString(), error_message: null, workflow_name: 'Email Follow-Up Sequence' },
                { id: 'run-5', status: 'completed', started_at: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(), completed_at: new Date(Date.now() - 26 * 60 * 60 * 1000 + 4100).toISOString(), error_message: null, workflow_name: 'Client Onboarding Workflow' },
                { id: 'run-6', status: 'completed', started_at: new Date(Date.now() - 30 * 60 * 60 * 1000).toISOString(), completed_at: new Date(Date.now() - 30 * 60 * 60 * 1000 + 6200).toISOString(), error_message: null, workflow_name: 'Stripe Payment → Google Sheets' },
                { id: 'run-7', status: 'running', started_at: new Date(Date.now() - 30 * 1000).toISOString(), completed_at: null, error_message: null, workflow_name: 'New Lead → Slack Notification' },
            ];
            return NextResponse.json({ runs: demoRuns });
        }

        await ensureAutomationTables();
        const { searchParams } = new URL(request.url);
        const automationId = searchParams.get('automationId');

        let sql = `
            SELECT r.id, r.status, r.started_at, r.completed_at, r.error_message,
                   w.name as workflow_name
            FROM workflow_runs r
            JOIN workflow_definitions w ON r.workflow_id = w.id
            WHERE r.org_id = $1
        `;
        const params = [user.org_id];

        if (automationId) {
            sql += ` AND r.workflow_id = $2`;
            params.push(automationId);
        }

        sql += ` ORDER BY r.started_at DESC LIMIT 50`;

        const result = await query(sql, params);

        return NextResponse.json({ runs: result.rows });
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
