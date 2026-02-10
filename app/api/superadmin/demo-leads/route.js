import { NextResponse } from 'next/server';
import { query } from '@/utils/db';
import { requireSuperAdmin } from '@/utils/auth';
import { ensureDemoLeadsTable } from '@/utils/ensure-demo-leads-table';

function toCsvValue(value) {
    const raw = value == null ? '' : String(value);
    return `"${raw.replace(/"/g, '""')}"`;
}

export async function GET(request) {
    try {
        await requireSuperAdmin(request);
        await ensureDemoLeadsTable();

        const { searchParams } = new URL(request.url);
        const limit = Math.min(parseInt(searchParams.get('limit') || '100', 10), 500);
        const format = String(searchParams.get('format') || '').toLowerCase();

        const result = await query(
            `SELECT dl.id, dl.name, dl.email, dl.marketing_opt_in, dl.source, dl.ip_address, dl.created_at,
                    dl.user_id, dl.org_id,
                    o.name AS organisation_name
             FROM demo_leads dl
             LEFT JOIN organisations o ON o.id = dl.org_id
             ORDER BY dl.created_at DESC
             LIMIT $1`,
            [limit]
        );

        if (format === 'csv') {
            const header = [
                'id',
                'name',
                'email',
                'marketing_opt_in',
                'source',
                'ip_address',
                'created_at',
                'organisation_name',
                'user_id',
                'org_id',
            ];
            const rows = result.rows.map((lead) => [
                lead.id,
                lead.name,
                lead.email,
                lead.marketing_opt_in,
                lead.source,
                lead.ip_address,
                lead.created_at,
                lead.organisation_name,
                lead.user_id,
                lead.org_id,
            ]);
            const csv = [
                header.map(toCsvValue).join(','),
                ...rows.map((row) => row.map(toCsvValue).join(',')),
            ].join('\n');

            return new NextResponse(csv, {
                status: 200,
                headers: {
                    'Content-Type': 'text/csv; charset=utf-8',
                    'Content-Disposition': `attachment; filename="demo-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
                },
            });
        }

        return NextResponse.json({ leads: result.rows });
    } catch (error) {
        console.error('Get demo leads error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to fetch demo leads' },
            { status: error.message === 'Superadmin access required' ? 403 : 500 }
        );
    }
}

export async function DELETE(request) {
    try {
        await requireSuperAdmin(request);
        await ensureDemoLeadsTable();

        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        const clearAll = searchParams.get('all') === 'true';

        if (!id && !clearAll) {
            return NextResponse.json(
                { error: 'Provide either id or all=true' },
                { status: 400 }
            );
        }

        if (clearAll) {
            const deleted = await query(`DELETE FROM demo_leads`);
            return NextResponse.json({
                success: true,
                deletedCount: deleted.rowCount || 0,
            });
        }

        const deleted = await query(
            `DELETE FROM demo_leads WHERE id = $1`,
            [id]
        );

        if (!deleted.rowCount) {
            return NextResponse.json(
                { error: 'Lead not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            deletedCount: deleted.rowCount || 0,
        });
    } catch (error) {
        console.error('Delete demo lead(s) error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to delete demo lead(s)' },
            { status: error.message === 'Superadmin access required' ? 403 : 500 }
        );
    }
}
