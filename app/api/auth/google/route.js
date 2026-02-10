import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { getUserFromToken } from '@/utils/auth';

export const dynamic = 'force-dynamic';

function normalizeUrl(value) {
    const trimmed = String(value || '').trim().replace(/^['"]|['"]$/g, '');
    return trimmed.replace(/\/$/, '');
}

function normalizeSecret(value) {
    return String(value || '').trim().replace(/^['"]|['"]$/g, '');
}

export async function GET(request) {
    try {
        const clientId = normalizeSecret(process.env.GOOGLE_OAUTH_CLIENT_ID);
        const configuredRedirectUri = normalizeUrl(process.env.GOOGLE_OAUTH_REDIRECT_URI);

        // Use the actual host the user is on, not the env variable
        // This ensures cookies work correctly on custom domains
        const host = request.headers.get('host');
        const protocol = request.headers.get('x-forwarded-proto') || 'https';
        const originUrl = `${protocol}://${host}`.replace(/\/$/, '');
        const envAppUrl = normalizeUrl(process.env.NEXT_PUBLIC_APP_URL);

        // For the redirect URI, use the env URL (which is registered with Google)
        // But store the origin URL in state so we can redirect back correctly
        const appUrl = envAppUrl;

        if (!clientId) {
            return NextResponse.json(
                { error: 'Google OAuth not configured' },
                { status: 500 }
            );
        }

        // Generate state for CSRF protection and context
        const csrfToken = crypto.randomBytes(32).toString('hex');
        const action = request.nextUrl.searchParams.get('action') || 'signin';
        const returnTo = request.nextUrl.searchParams.get('return_to') || '/dashboard';

        // For "link" action, we need to get the current user ID from auth cookie
        // and include it in state (since cookies won't be available in callback due to SameSite)
        let userId = null;
        let orgId = null;
        if (action === 'link') {
            const cookieStore = cookies();
            let authToken = cookieStore.get('auth_token')?.value;

            // Fallback: Check search params for auth_token (passed from client)
            if (!authToken) {
                authToken = request.nextUrl.searchParams.get('auth_token');
                if (authToken) {
                    console.log('[GoogleAuth] Using auth_token from URL params');
                }
            }

            if (authToken) {
                const currentUser = await getUserFromToken(authToken);
                if (currentUser) {
                    userId = currentUser.id;
                    orgId = currentUser.org_id;
                    console.log('[GoogleAuth] Link mode - storing user in state:', userId);
                } else {
                    console.log('[GoogleAuth] Link mode - invalid auth token, will fail in callback');
                }
            } else {
                console.log('[GoogleAuth] Link mode - no auth token cookie found');
            }

            if (!userId) {
                console.error('[GoogleAuth] Link mode - FAILED to identify user from cookie');
                return NextResponse.redirect(
                    `${originUrl}${returnTo}?error=${encodeURIComponent('Could not verify identity for linking. Please log in again.')}`
                );
            }
        }

        // Use a single canonical callback URI for OAuth auth + token exchange.
        const redirectUri = configuredRedirectUri || `${(envAppUrl || originUrl)}/api/auth/google/callback`;

        const stateData = {
            csrf: csrfToken,
            action,
            returnTo,
            originUrl,  // Store the origin URL so callback can redirect back to correct domain
            userId,     // Store user ID for link action (bypasses SameSite cookie issue)
            orgId,      // Store org ID for link action
            redirectUri // Persist exact redirect URI used for auth request
        };
        const state = JSON.stringify(stateData);

        console.log('[GoogleAuth] originUrl (where user came from):', originUrl);
        console.log('[GoogleAuth] appUrl from env:', envAppUrl);
        console.log('[GoogleAuth] configured redirect uri:', configuredRedirectUri || '(not set)');
        console.log('[GoogleAuth] Generated redirectUri:', redirectUri);

        // Keep basic sign-in separate from Workspace linking scopes.
        // Requesting restricted Workspace scopes during sign-in can trigger
        // Google OAuth policy blocks for unverified apps.
        const signinScopes = [
            'openid',
            'email',
            'profile'
        ];
        const linkScopes = [
            'openid',
            'email',
            'profile',
            'https://www.googleapis.com/auth/gmail.modify',
            'https://www.googleapis.com/auth/drive',
            'https://www.googleapis.com/auth/documents',
            'https://www.googleapis.com/auth/spreadsheets',
            'https://www.googleapis.com/auth/calendar'
        ];
        const scopes = (action === 'link' ? linkScopes : signinScopes).join(' ');

        const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: redirectUri,
            response_type: 'code',
            scope: scopes,
            access_type: 'offline',
            prompt: 'consent',
            state: state,
        });

        const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

        // Set state cookie for verification in callback
        const response = NextResponse.redirect(authUrl);
        response.cookies.set('google_oauth_state', state, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 600, // 10 minutes
            path: '/',
        });

        return response;
    } catch (error) {
        console.error('Google OAuth initiation error:', error);
        return NextResponse.json(
            { error: 'Failed to initiate Google sign-in' },
            { status: 500 }
        );
    }
}
