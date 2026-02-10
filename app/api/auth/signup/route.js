import { NextResponse } from 'next/server';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { query, getClient } from '@/utils/db';
import { hashPassword, generateToken } from '@/utils/auth';
import { ensureDemoLeadsTable } from '@/utils/ensure-demo-leads-table';

const DEMO_LEAD_EMAIL_TO = process.env.DEMO_LEAD_EMAIL_TO || 'daniel@operon.uk';

const {
    SUPPORT_SMTP_HOST,
    SUPPORT_SMTP_PORT,
    SUPPORT_SMTP_USER,
    SUPPORT_SMTP_PASS,
    SUPPORT_EMAIL_FROM,
} = process.env;

function ensureDemoLeadMailerConfig() {
    if (!SUPPORT_SMTP_HOST || !SUPPORT_SMTP_PORT || !SUPPORT_SMTP_USER || !SUPPORT_SMTP_PASS) {
        throw new Error('Demo lead email is not configured. Set SUPPORT_SMTP_HOST, SUPPORT_SMTP_PORT, SUPPORT_SMTP_USER, SUPPORT_SMTP_PASS.');
    }
}

async function sendDemoLeadEmail({ name, email, ip, userAgent, marketingOptIn, userId, orgId }) {
    ensureDemoLeadMailerConfig();

    const transporter = nodemailer.createTransport({
        host: SUPPORT_SMTP_HOST,
        port: Number(SUPPORT_SMTP_PORT),
        secure: Number(SUPPORT_SMTP_PORT) === 465,
        auth: {
            user: SUPPORT_SMTP_USER,
            pass: SUPPORT_SMTP_PASS,
        },
    });

    const nowIso = new Date().toISOString();
    const safeName = String(name || '').trim() || 'Unknown';

    const html = `
        <h2>New Operon Demo Lead</h2>
        <p><strong>Name:</strong> ${safeName}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Marketing Opt-in:</strong> ${marketingOptIn ? 'Yes' : 'No'}</p>
        <p><strong>User ID:</strong> ${userId}</p>
        <p><strong>Org ID:</strong> ${orgId}</p>
        <p><strong>IP:</strong> ${ip}</p>
        <p><strong>User Agent:</strong> ${userAgent}</p>
        <p><strong>Captured At:</strong> ${nowIso}</p>
    `;

    const text = [
        'New Operon Demo Lead',
        `Name: ${safeName}`,
        `Email: ${email}`,
        `Marketing Opt-in: ${marketingOptIn ? 'Yes' : 'No'}`,
        `User ID: ${userId}`,
        `Org ID: ${orgId}`,
        `IP: ${ip}`,
        `User Agent: ${userAgent}`,
        `Captured At: ${nowIso}`,
    ].join('\n');

    await transporter.sendMail({
        from: SUPPORT_EMAIL_FROM || SUPPORT_SMTP_USER,
        to: DEMO_LEAD_EMAIL_TO,
        subject: `New demo lead: ${safeName} <${email}>`,
        replyTo: email,
        html,
        text,
    });
}

async function seedDemoWorkspace(orgId, userId) {
    const demoTasks = [
        {
            title: 'Review today\'s priority inbox',
            description: 'Start by triaging the top 5 conversations and assigning follow-ups.',
            priority: 'high',
            status: 'pending',
            dueDays: 0,
        },
        {
            title: 'Set up first automation',
            description: 'Create one rule to classify inbound messages and draft a response.',
            priority: 'medium',
            status: 'in_progress',
            dueDays: 1,
        },
        {
            title: 'Connect calendar integration',
            description: 'Link a calendar provider to enable scheduling workflows.',
            priority: 'low',
            status: 'pending',
            dueDays: 3,
        },
        {
            title: 'Tag 10 leads from inbound forms',
            description: 'Apply lead scoring tags and route qualified leads to sales.',
            priority: 'high',
            status: 'pending',
            dueDays: 1,
        },
        {
            title: 'Create weekly metrics report',
            description: 'Generate a performance snapshot for open, won, and stalled opportunities.',
            priority: 'medium',
            status: 'completed',
            dueDays: -1,
        },
        {
            title: 'Publish follow-up email template',
            description: 'Finalize and save a reusable outreach template for nurture campaigns.',
            priority: 'low',
            status: 'completed',
            dueDays: -2,
        },
        {
            title: 'Review overdue opportunities',
            description: 'Identify accounts with no touchpoint in 14+ days and assign next actions.',
            priority: 'high',
            status: 'in_progress',
            dueDays: 0,
        },
        {
            title: 'Verify webhook delivery logs',
            description: 'Check failed webhook attempts and reprocess any critical events.',
            priority: 'medium',
            status: 'pending',
            dueDays: 2,
        },
    ];

    try {
        for (const task of demoTasks) {
            const dueDate = new Date();
            dueDate.setDate(dueDate.getDate() + task.dueDays);

            await query(
                `INSERT INTO detected_tasks (org_id, user_id, title, description, priority, status, due_date)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [orgId, userId, task.title, task.description, task.priority, task.status, dueDate]
            );
        }

        await query(
            `INSERT INTO user_activity (org_id, user_id, activity_type, description)
             VALUES ($1, $2, 'demo_workspace_seeded', $3)`,
            [orgId, userId, 'Demo workspace seeded with starter tasks']
        );
    } catch (error) {
        console.error('Demo workspace seed skipped:', error.message);
    }
}

export async function POST(request) {
    try {
        const {
            email,
            password,
            firstName,
            lastName,
            marketingOptIn = false,
            trialMode = 'demo',
        } = await request.json();
        const wantsDemoWorkspace = trialMode === 'demo';
        const trimmedFirstName = typeof firstName === 'string' ? firstName.trim() : '';
        const normalizedEmail = String(email).trim().toLowerCase();
        const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);

        if (!normalizedEmail || !looksLikeEmail) {
            return NextResponse.json(
                { error: 'A valid email is required' },
                { status: 400 }
            );
        }

        if (wantsDemoWorkspace && trimmedFirstName.length < 2) {
            return NextResponse.json(
                { error: 'Name and email are required to access the demo' },
                { status: 400 }
            );
        }

        if (!wantsDemoWorkspace && !password) {
            return NextResponse.json(
                { error: 'Password is required for full account signup' },
                { status: 400 }
            );
        }

        const passwordToUse = password || `${crypto.randomBytes(16).toString('hex')}!aA1`;
        const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
            request.headers.get('x-real-ip') ||
            'unknown';
        const userAgent = request.headers.get('user-agent') || 'unknown';

        if (wantsDemoWorkspace) {
            await ensureDemoLeadsTable();
        }

        // Check if user already exists
        const existingUser = await query(
            'SELECT id FROM users WHERE email = $1',
            [normalizedEmail]
        );

        if (existingUser.rows.length > 0) {
            return NextResponse.json(
                { error: 'User already exists' },
                { status: 400 }
            );
        }

        // Hash password
        const passwordHash = await hashPassword(passwordToUse);

        // Check if this is the first user
        const userCount = await query('SELECT COUNT(*) as count FROM users');
        const isFirstUser = parseInt(userCount.rows[0].count) === 0;

        const client = await getClient();

        try {
            await client.query('BEGIN');

            // Create user
            const userResult = await client.query(
                `INSERT INTO users (email, first_name, last_name)
         VALUES ($1, $2, $3)
         RETURNING id, email, first_name, last_name, created_at`,
                [normalizedEmail, trimmedFirstName || null, lastName || null]
            );

            const user = userResult.rows[0];

            // Create auth account
            await client.query(
                `INSERT INTO auth_accounts (user_id, provider, password_hash)
         VALUES ($1, 'email', $2)`,
                [user.id, passwordHash]
            );

            let orgId;

            if (wantsDemoWorkspace) {
                // Force all demo signups into one shared demo organization.
                const explicitDemoOrgId = String(process.env.DEMO_ORG_ID || '').trim();
                const demoOrgName = String(process.env.DEMO_ORG_NAME || 'Operon Demo Organization').trim();

                if (explicitDemoOrgId) {
                    const configuredOrg = await client.query(
                        `SELECT id FROM organisations WHERE id = $1 LIMIT 1`,
                        [explicitDemoOrgId]
                    );
                    if (configuredOrg.rows.length > 0) {
                        orgId = configuredOrg.rows[0].id;
                    }
                }

                if (!orgId) {
                    // Prevent race conditions where multiple requests create duplicate demo orgs.
                    await client.query(`SELECT pg_advisory_xact_lock(hashtext('operon_demo_org_singleton'))`);

                    const hasIsDemoColumn = await client.query(
                        `SELECT EXISTS (
                            SELECT 1
                            FROM information_schema.columns
                            WHERE table_schema = 'public'
                              AND table_name = 'organisations'
                              AND column_name = 'is_demo'
                        ) AS exists`
                    );

                    if (hasIsDemoColumn.rows[0]?.exists) {
                        const demoOrg = await client.query(
                            `SELECT id
                             FROM organisations
                             WHERE is_demo = true
                             ORDER BY created_at ASC
                             LIMIT 1`
                        );
                        if (demoOrg.rows.length > 0) {
                            orgId = demoOrg.rows[0].id;
                        } else {
                            const createdDemoOrg = await client.query(
                                `INSERT INTO organisations (name, is_demo, demo_seeded_at)
                                 VALUES ($1, true, CURRENT_TIMESTAMP)
                                 RETURNING id`,
                                [demoOrgName]
                            );
                            orgId = createdDemoOrg.rows[0].id;
                        }
                    } else {
                        // Backward-compatible fallback when demo metadata columns are not available.
                        const demoOrgByName = await client.query(
                            `SELECT id
                             FROM organisations
                             WHERE name = $1
                             ORDER BY created_at ASC
                             LIMIT 1`,
                            [demoOrgName]
                        );
                        if (demoOrgByName.rows.length > 0) {
                            orgId = demoOrgByName.rows[0].id;
                        } else {
                            const createdDemoOrg = await client.query(
                                `INSERT INTO organisations (name)
                                 VALUES ($1)
                                 RETURNING id`,
                                [demoOrgName]
                            );
                            orgId = createdDemoOrg.rows[0].id;
                        }
                    }
                }

                if (!orgId) {
                    await client.query('ROLLBACK');
                    return NextResponse.json(
                        { error: 'Demo workspace is not available yet. Please try again shortly.' },
                        { status: 503 }
                    );
                }
            } else {
                // Full account signup gets a dedicated organization.
                const orgOwnerName = trimmedFirstName || normalizedEmail;
                const orgResult = await client.query(
                    `INSERT INTO organisations (name)
                     VALUES ($1)
                     RETURNING id`,
                    [`${orgOwnerName}'s Organization`]
                );
                orgId = orgResult.rows[0].id;
            }

            // Add user to organization
            await client.query(
                `INSERT INTO org_members (org_id, user_id, role, is_admin, is_active)
                 VALUES ($1, $2, 'admin', true, true)`,
                [orgId, user.id]
            );

            // Store signup-time marketing consent choice when table exists.
            const marketingTableResult = await client.query(
                `SELECT to_regclass('public.marketing_consents') IS NOT NULL AS exists`
            );
            if (marketingTableResult.rows[0]?.exists) {
                await client.query(
                    `INSERT INTO marketing_consents 
                        (user_id, consent_type, consented, consented_at, consent_source, ip_address, user_agent)
                     VALUES ($1, 'email_marketing', $2, CURRENT_TIMESTAMP, 'signup_form', $3, $4)
                     ON CONFLICT (user_id, consent_type)
                     DO UPDATE SET
                        consented = EXCLUDED.consented,
                        consented_at = CURRENT_TIMESTAMP,
                        consent_source = EXCLUDED.consent_source,
                        ip_address = EXCLUDED.ip_address,
                        user_agent = EXCLUDED.user_agent,
                        updated_at = CURRENT_TIMESTAMP`,
                    [user.id, !!marketingOptIn, ip, userAgent]
                );
            } else if (process.env.NODE_ENV !== 'production') {
                console.warn('marketing_consents table not available yet; skipping consent capture.');
            }

            // Log activity
            await client.query(
                `INSERT INTO user_activity (org_id, user_id, activity_type, description)
         VALUES ($1, $2, 'user_created', $3)`,
                [orgId, user.id, `User ${normalizedEmail} signed up`]
            );

            if (wantsDemoWorkspace) {
                await client.query(
                    `INSERT INTO demo_leads (user_id, org_id, name, email, marketing_opt_in, source, ip_address, user_agent)
                     VALUES ($1, $2, $3, $4, $5, 'demo_form', $6, $7)`,
                    [user.id, orgId, trimmedFirstName, normalizedEmail, !!marketingOptIn, ip, userAgent]
                );

                await client.query(
                    `INSERT INTO user_activity (org_id, user_id, activity_type, description)
                     VALUES ($1, $2, 'demo_lead_captured', $3)`,
                    [
                        orgId,
                        user.id,
                        `Demo lead captured for ${trimmedFirstName} <${normalizedEmail}> from IP ${ip}. Marketing opt-in: ${marketingOptIn ? 'yes' : 'no'}`,
                    ]
                );
            }

            await client.query('COMMIT');

            if (wantsDemoWorkspace) {
                // Do not block demo access if SMTP has transient issues.
                void sendDemoLeadEmail({
                    name: trimmedFirstName,
                    email: normalizedEmail,
                    ip,
                    userAgent,
                    marketingOptIn: !!marketingOptIn,
                    userId: user.id,
                    orgId,
                }).catch(async (emailError) => {
                    console.error('Demo lead email send failed:', emailError.message);
                    try {
                        await query(
                            `INSERT INTO user_activity (org_id, user_id, activity_type, description)
                             VALUES ($1, $2, 'demo_lead_email_failed', $3)`,
                            [orgId, user.id, `Demo lead email failed: ${emailError.message}`]
                        );
                    } catch (activityError) {
                        console.error('Failed to log demo lead email failure:', activityError.message);
                    }
                });

                // Non-blocking seed so signup remains fast.
                void seedDemoWorkspace(orgId, user.id);
            }

            // Generate token
            const token = generateToken({ userId: user.id, orgId });

            return NextResponse.json({
                success: true,
                user: {
                    id: user.id,
                    email: user.email,
                    firstName: user.first_name,
                    lastName: user.last_name,
                },
                token,
                isFirstUser,
                isDemo: wantsDemoWorkspace,
            });
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    } catch (error) {
        console.error('Signup error:', error);
        const isProduction = process.env.NODE_ENV === 'production';
        return NextResponse.json(
            {
                error: 'Failed to create account',
                ...(isProduction ? {} : { details: error.message })
            },
            { status: 500 }
        );
    }
}
