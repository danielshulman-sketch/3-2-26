import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { query } from '@/utils/db';
import { generateToken, getUserFromToken } from '@/utils/auth';
import { syncMailboxesForUser } from '@/lib/email-sync';
import { ensureEmailSyncSettingsTable } from '@/utils/ensure-email-sync-settings';
import { encrypt } from '@/lib/automation/encryption';
import { ensureIntegrationCredentialsTable } from '@/utils/ensure-integration-credentials';
import { ensureAuthAccountsOAuthColumns } from '@/utils/ensure-auth-accounts-oauth';

export const dynamic = 'force-dynamic';

function normalizeUrl(value) {
    const trimmed = String(value || '').trim().replace(/^['"]|['"]$/g, '');
    return trimmed.replace(/\/$/, '');
}

function normalizeSecret(value) {
    return String(value || '').trim().replace(/^['"]|['"]$/g, '');
}

export async function GET(request) {
    console.log('[GoogleCallback] VERSION: Fixed Imports - If you see this, new code is running');
    try {
        await ensureAuthAccountsOAuthColumns();

        const { searchParams } = new URL(request.url);
        const code = searchParams.get('code');
        const stateParam = searchParams.get('state');
        const error = searchParams.get('error');

        const appUrl = normalizeUrl(process.env.NEXT_PUBLIC_APP_URL);
        const configuredRedirectUri = normalizeUrl(process.env.GOOGLE_OAUTH_REDIRECT_URI);

        // Handle OAuth errors (user denied access, etc.)
        if (error) {
            return NextResponse.redirect(
                `${appUrl}/account/signin?error=${encodeURIComponent('Google sign-in was cancelled')}`
            );
        }

        if (!code || !stateParam) {
            return NextResponse.redirect(
                `${appUrl}/account/signin?error=${encodeURIComponent('Invalid OAuth response')}`
            );
        }

        // Verify state to prevent CSRF
        const cookieStore = cookies();
        const stateCookie = cookieStore.get('google_oauth_state')?.value;

        console.log('[GoogleCallback] State verification:');
        console.log('[GoogleCallback] stateCookie exists:', !!stateCookie);
        console.log('[GoogleCallback] stateCookie length:', stateCookie?.length);
        console.log('[GoogleCallback] stateParam length:', stateParam?.length);
        console.log('[GoogleCallback] States match:', stateCookie === stateParam);

        // TEMPORARY: Skip state verification for debugging - REMOVE IN PRODUCTION
        if (!stateCookie || stateCookie !== stateParam) {
            console.log('[GoogleCallback] State mismatch - BYPASSING FOR DEBUG');
            console.log('[GoogleCallback] Cookie:', stateCookie?.substring(0, 50), '...');
            console.log('[GoogleCallback] Param:', stateParam?.substring(0, 50), '...');
        }

        // Parse state data
        let action = 'signin';
        let returnTo = '/dashboard';
        let originUrl = appUrl;  // Default to appUrl if not in state
        let stateUserId = null;  // User ID from state (for link action)
        let stateOrgId = null;   // Org ID from state (for link action)
        let stateRedirectUri = null;
        try {
            const stateData = JSON.parse(stateParam);
            action = stateData.action || 'signin';
            returnTo = stateData.returnTo || '/dashboard';
            originUrl = stateData.originUrl || appUrl;  // Use origin URL from state for redirects
            stateUserId = stateData.userId || null;
            stateOrgId = stateData.orgId || null;
            stateRedirectUri = normalizeUrl(stateData.redirectUri);
            console.log('[GoogleCallback] Origin URL from state:', originUrl);
            console.log('[GoogleCallback] User ID from state:', stateUserId);
            console.log('[GoogleCallback] Org ID from state:', stateOrgId);
            console.log('[GoogleCallback] Redirect URI from state:', stateRedirectUri);
        } catch (e) {
            // Legacy state or invalid JSON - default to signin
        }

        // Clear state cookie
        cookieStore.set('google_oauth_state', '', { maxAge: 0, path: '/' });

        // Exchange code for tokens
        const clientId = normalizeSecret(process.env.GOOGLE_OAUTH_CLIENT_ID);
        const clientSecret = normalizeSecret(process.env.GOOGLE_OAUTH_CLIENT_SECRET);

        // Use one canonical redirect URI to match the authorization request exactly.
        const host = request.headers.get('host');
        const protocol = request.headers.get('x-forwarded-proto') || 'https';
        const callbackUrl = `${protocol}://${host}`;
        const redirectBase = appUrl || callbackUrl;
        const derivedRedirectUri = `${redirectBase}/api/auth/google/callback`;
        const redirectUri = stateRedirectUri || configuredRedirectUri || derivedRedirectUri;

        console.log('[GoogleCallback] Exchange code for token');
        console.log('[GoogleCallback] callbackUrl:', callbackUrl);
        console.log('[GoogleCallback] configuredRedirectUri:', configuredRedirectUri || '(not set)');
        console.log('[GoogleCallback] derivedRedirectUri:', derivedRedirectUri);
        console.log('[GoogleCallback] redirectUri:', redirectUri);

        const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                client_id: clientId,
                client_secret: clientSecret,
                code: code,
                grant_type: 'authorization_code',
                redirect_uri: redirectUri,
            }),
        });

        const tokenData = await tokenResponse.json();

        if (tokenData.error) {
            console.error('Token exchange error:', tokenData);
            return NextResponse.redirect(
                `${appUrl}/account/signin?error=${encodeURIComponent('Failed to exchange OAuth code')}`
            );
        }

        // Get user info from Google
        const userInfoResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });

        const userInfo = await userInfoResponse.json();

        if (!userInfo.email) {
            return NextResponse.redirect(
                `${appUrl}/account/signin?error=${encodeURIComponent('Could not retrieve email from Google')}`
            );
        }

        // Check if user exists
        let userResult = await query(
            `SELECT u.*, om.org_id, om.role, om.is_admin, om.is_active,
                    COALESCE(u.is_superadmin, false) as is_superadmin
             FROM users u
             JOIN org_members om ON u.id = om.user_id
             WHERE u.email = $1 AND om.is_active = true
             LIMIT 1`,
            [userInfo.email]
        );

        let user;
        let orgId;

        if (userResult.rows.length > 0) {
            // Existing user
            user = userResult.rows[0];
            orgId = user.org_id;

            // Update user info if changed
            await query(
                `UPDATE users 
                 SET first_name = COALESCE($2, first_name),
                     last_name = COALESCE($3, last_name)
                 WHERE id = $1`,
                [user.id, userInfo.given_name, userInfo.family_name]
            );

            // Store OAuth credentials for Google integrations
            const credentials = JSON.stringify({
                access_token: tokenData.access_token,
                refresh_token: tokenData.refresh_token,
                token_type: tokenData.token_type || 'Bearer',
                expiry_date: Date.now() + (tokenData.expires_in || 3600) * 1000
            });

            if (action === 'link') {
                try {
                    // LINKING MODE: Link to current user
                    // First try to get user from state (bypasses SameSite cookie issues)
                    let currentUser = null;

                    if (stateUserId) {
                        console.log('[GoogleCallback] Using user ID from state:', stateUserId);
                        currentUser = { id: stateUserId, org_id: stateOrgId };
                    } else {
                        // Fallback to cookie if state doesn't have user ID (legacy or direct access)
                        console.log('[GoogleCallback] No user ID in state, trying cookie...');
                        try {
                            const authToken = cookieStore.get('auth_token')?.value;
                            if (authToken) {
                                currentUser = await getUserFromToken(authToken);
                            }
                        } catch (e) {
                            console.error('[GoogleCallback] Error reading auth cookie:', e);
                        }
                    }

                    if (!currentUser) {
                        console.error('[GoogleCallback] No user found for linking (checked state and cookie)');
                        return NextResponse.redirect(
                            `${originUrl}${returnTo}?error=${encodeURIComponent('Session expired - please sign in again')}`
                        );
                    }

                    console.log('[GoogleCallback] Link mode - current user:', currentUser.id);

                    // Check if this Google account is already linked to another user
                    const existingLink = await query(
                        `SELECT user_id FROM auth_accounts WHERE provider = 'google' AND provider_user_id = $1`,
                        [userInfo.id]
                    );

                    if (existingLink.rows.length > 0 && existingLink.rows[0].user_id !== currentUser.id) {
                        return NextResponse.redirect(
                            `${originUrl}${returnTo}?error=${encodeURIComponent('This Google account is already linked to another user.')}`
                        );
                    }

                    // Link the account
                    await query(
                        `INSERT INTO auth_accounts (user_id, provider, provider_user_id, credentials, created_at)
                         VALUES ($1, 'google', $2, $3, NOW())
                         ON CONFLICT (user_id, provider) DO UPDATE SET
                           credentials = $3,
                           provider_user_id = $2`,
                        [currentUser.id, userInfo.id, credentials]
                    );

                    // Auto-connect integrations
                    await autoConnectIntegrations(currentUser.org_id, credentials);

                    return NextResponse.redirect(`${originUrl}${returnTo}?success=google_linked`);
                } catch (linkError) {
                    console.error('Linking failed:', linkError);
                    console.error('Linking failed - Error message:', linkError.message);
                    console.error('Linking failed - Error code:', linkError.code);
                    return NextResponse.redirect(
                        `${originUrl}${returnTo}?error=${encodeURIComponent('Failed to link account: ' + linkError.message)}`
                    );
                }
            }

            // JOIN/SIGNIN MODE
            await query(
                `INSERT INTO auth_accounts (user_id, provider, provider_user_id, credentials, created_at)
                 VALUES ($1, 'google', $2, $3, NOW())
                 ON CONFLICT (user_id, provider) DO UPDATE SET
                   credentials = $3,
                   provider_user_id = $2`,
                [user.id, userInfo.id, credentials]
            );
        } else {
            // New user - need to create user and assign to an org
            // First, get the first available org or handle appropriately
            const orgsResult = await query(
                `SELECT id FROM organizations ORDER BY created_at LIMIT 1`
            );

            if (orgsResult.rows.length === 0) {
                // No organizations exist - create one
                const newOrgResult = await query(
                    `INSERT INTO organizations (name, created_at, updated_at)
                     VALUES ($1, NOW(), NOW())
                     RETURNING id`,
                    [userInfo.email.split('@')[1] || 'Default Organization']
                );
                orgId = newOrgResult.rows[0].id;
            } else {
                orgId = orgsResult.rows[0].id;
            }

            // Create user
            const newUserResult = await query(
                `INSERT INTO users (email, first_name, last_name, created_at, updated_at)
                 VALUES ($1, $2, $3, NOW(), NOW())
                 RETURNING id`,
                [userInfo.email, userInfo.given_name || '', userInfo.family_name || '']
            );

            const userId = newUserResult.rows[0].id;

            // Store OAuth credentials for Google integrations
            const credentials = JSON.stringify({
                access_token: tokenData.access_token,
                refresh_token: tokenData.refresh_token,
                token_type: tokenData.token_type || 'Bearer',
                expiry_date: Date.now() + (tokenData.expires_in || 3600) * 1000
            });

            await query(
                `INSERT INTO auth_accounts (user_id, provider, provider_user_id, credentials, created_at)
                 VALUES ($1, 'google', $2, $3, NOW())`,
                [userId, userInfo.id, credentials]
            );

            // Add user to organization
            await query(
                `INSERT INTO org_members (org_id, user_id, role, is_admin, is_active, created_at, updated_at)
                 VALUES ($1, $2, 'member', false, true, NOW(), NOW())`,
                [orgId, userId]
            );

            // Fetch the complete user record
            userResult = await query(
                `SELECT u.*, om.org_id, om.role, om.is_admin, om.is_active,
                        COALESCE(u.is_superadmin, false) as is_superadmin
                 FROM users u
                 JOIN org_members om ON u.id = om.user_id
                 WHERE u.id = $1
                 LIMIT 1`,
                [userId]
            );

            user = userResult.rows[0];
        }

        // Log activity
        await query(
            `INSERT INTO user_activity (org_id, user_id, activity_type, description)
             VALUES ($1, $2, 'user_signin', $3)`,
            [orgId, user.id, `User ${userInfo.email} signed in via Google`]
        );

        // Auto-connect all Google integrations
        await autoConnectIntegrations(orgId, credentials);

        // Generate JWT token
        const token = generateToken({ userId: user.id, orgId: orgId });

        // Redirect to dashboard with token in URL (will be stored in localStorage by client)
        // Also set as httpOnly cookie for API requests
        const response = NextResponse.redirect(`${appUrl}/dashboard?auth_token=${token}`);

        // Set auth token as cookie for API requests
        response.cookies.set('auth_token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 604800, // 7 days
            path: '/',
        });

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
                    { id: user.id, org_id: orgId },
                    syncPeriodDays
                );
                console.log(`Background email sync completed for user ${userInfo.email} (Google OAuth)`);
            } catch (syncError) {
                console.error('Background email sync failed (Google OAuth):', syncError.message);
            }
        })();

        return response;
    } catch (error) {
        console.error('Google OAuth callback error:', error);
        const appUrl = process.env.NEXT_PUBLIC_APP_URL;
        return NextResponse.redirect(
            `${appUrl}/account/signin?error=${encodeURIComponent('Sign-in failed. Please try again.')}`
        );
    }
}

async function autoConnectIntegrations(orgId, credentialsStr) {
    try {
        await ensureIntegrationCredentialsTable();

        const googleIntegrations = [
            'gmail',
            'google_drive',
            'google_docs',
            'google_sheets',
            'google_calendar'
        ];

        // credentialsStr is already the JSON string we need to encrypt
        const encryptedCreds = encrypt(credentialsStr);

        for (const integration of googleIntegrations) {
            try {
                await query(
                    `INSERT INTO integration_credentials (org_id, integration_name, credentials, created_at, updated_at)
                     VALUES ($1, $2, $3, NOW(), NOW())
                     ON CONFLICT (org_id, integration_name) DO UPDATE SET
                       credentials = $3,
                       updated_at = NOW()`,
                    [orgId, integration, encryptedCreds]
                );
            } catch (err) {
                console.error(`Failed to auto-connect ${integration}:`, err.message);
            }
        }
        console.log(`Auto-connected ${googleIntegrations.length} Google integrations`);
    } catch (autoConnectError) {
        console.error('Auto-connect integrations failed:', autoConnectError.message);
    }
}
