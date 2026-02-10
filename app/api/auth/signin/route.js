import { NextResponse } from 'next/server';
import { query } from '@/utils/db';
import { verifyPassword, generateToken } from '@/utils/auth';
import { syncMailboxesForUser } from '@/lib/email-sync';
import { ensureEmailSyncSettingsTable } from '@/utils/ensure-email-sync-settings';

export const dynamic = 'force-dynamic';

export async function POST(request) {
    try {
        const { email, password } = await request.json();

        if (!email || !password) {
            return NextResponse.json(
                { error: 'Email and password are required' },
                { status: 400 }
            );
        }

        // Get user with auth account
        const result = await query(
            `SELECT u.id, u.email, u.first_name, u.last_name, 
              COALESCE(u.is_superadmin, false) as is_superadmin,
              a.password_hash, om.org_id, om.role, om.is_admin, om.is_active
       FROM users u
       JOIN auth_accounts a ON u.id = a.user_id
       JOIN org_members om ON u.id = om.user_id
       WHERE u.email = $1 AND a.provider = 'email'
       LIMIT 1`,
            [email]
        );

        if (result.rows.length === 0) {
            return NextResponse.json(
                { error: 'Invalid email or password' },
                { status: 401 }
            );
        }

        const user = result.rows[0];
        let effectiveOrgId = user.org_id;
        let effectiveRole = user.role;
        let effectiveIsAdmin = user.is_admin;

        // Check if user is active
        if (!user.is_active) {
            return NextResponse.json(
                { error: 'Account is inactive' },
                { status: 403 }
            );
        }

        // Verify password
        const isValid = await verifyPassword(user.password_hash, password);

        if (!isValid) {
            return NextResponse.json(
                { error: 'Invalid email or password' },
                { status: 401 }
            );
        }

        // Ensure demo users sign into the shared demo organization.
        // If a demo lead record exists, prefer that org for token/session context.
        try {
            const demoOrgResult = await query(
                `SELECT dl.org_id
                 FROM demo_leads dl
                 WHERE dl.user_id = $1
                   AND dl.org_id IS NOT NULL
                 ORDER BY dl.created_at DESC
                 LIMIT 1`,
                [user.id]
            );

            const demoOrgId = demoOrgResult.rows[0]?.org_id;
            if (demoOrgId && demoOrgId !== effectiveOrgId) {
                const existingMembership = await query(
                    `SELECT id
                     FROM org_members
                     WHERE org_id = $1 AND user_id = $2
                     LIMIT 1`,
                    [demoOrgId, user.id]
                );

                if (existingMembership.rows.length > 0) {
                    await query(
                        `UPDATE org_members
                         SET is_active = true
                         WHERE org_id = $1 AND user_id = $2`,
                        [demoOrgId, user.id]
                    );
                } else {
                    await query(
                        `INSERT INTO org_members (org_id, user_id, role, is_admin, is_active)
                         VALUES ($1, $2, 'admin', true, true)`,
                        [demoOrgId, user.id]
                    );
                }

                const membershipResult = await query(
                    `SELECT role, is_admin
                     FROM org_members
                     WHERE org_id = $1 AND user_id = $2
                     LIMIT 1`,
                    [demoOrgId, user.id]
                );

                effectiveOrgId = demoOrgId;
                effectiveRole = membershipResult.rows[0]?.role ?? effectiveRole;
                effectiveIsAdmin = membershipResult.rows[0]?.is_admin ?? effectiveIsAdmin;
            }
        } catch (demoOrgError) {
            // Keep normal sign-in flow if demo tables are unavailable.
            console.warn('Demo org routing skipped on signin:', demoOrgError.message);
        }

        // Log activity (non-blocking)
        try {
            await query(
                `INSERT INTO user_activity (org_id, user_id, activity_type, description)
           VALUES ($1, $2, 'user_signin', $3)`,
                [effectiveOrgId, user.id, `User ${email} signed in`]
            );
        } catch (logError) {
            console.error('Failed to log user signin activity:', logError);
            // Continue execution - do not fail the login request
        }

        // Generate token
        const token = generateToken({ userId: user.id, orgId: effectiveOrgId });

        // Trigger background email sync (non-blocking)
        (async () => {
            try {
                await ensureEmailSyncSettingsTable();
                const settingsResult = await query(
                    `SELECT sync_period_days FROM user_email_sync_settings WHERE user_id = $1 LIMIT 1`,
                    [user.id]
                );
                const syncPeriodDays = settingsResult.rows[0]?.sync_period_days || 7;

                await syncMailboxesForUser(
                    { id: user.id, org_id: effectiveOrgId },
                    syncPeriodDays
                );
                console.log(`Background email sync completed for user ${email}`);
            } catch (syncError) {
                console.error('Background email sync failed:', syncError.message);
            }
        })();

        return NextResponse.json({
            success: true,
            user: {
                id: user.id,
                email: user.email,
                firstName: user.first_name,
                lastName: user.last_name,
                role: effectiveRole,
                isAdmin: effectiveIsAdmin,
                isSuperadmin: user.is_superadmin,
            },
            token,
        });
    } catch (error) {
        console.error('====================');
        console.error(' Signin error:', error);
        console.error('Error message:', error.message);
        console.error('Error stack:', error.stack);
        console.error('====================');
        const isProduction = process.env.NODE_ENV === 'production';
        return NextResponse.json(
            {
                error: 'Failed to sign in',
                ...(isProduction ? {} : { details: error.message })
            },
            { status: 500 }
        );
    }
}
