import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function normalizeUrl(value) {
    const trimmed = String(value || '').trim().replace(/^['"]|['"]$/g, '');
    return trimmed.replace(/\/$/, '');
}

export async function GET(request) {
    const appUrlRaw = process.env.NEXT_PUBLIC_APP_URL || '';
    const appUrl = normalizeUrl(appUrlRaw);
    const redirectUriRaw = process.env.GOOGLE_OAUTH_REDIRECT_URI || '';
    const redirectUriConfigured = normalizeUrl(redirectUriRaw);
    const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;

    // Check if client ID is set and mask it partially for security if shared
    const clientIdStatus = clientId
        ? `${clientId.substring(0, 15)}...${clientId.substring(clientId.length - 10)}`
        : 'MISSING';

    const redirectUri = redirectUriConfigured || `${appUrl}/api/auth/google/callback`;

    // Also check host header to see how Vercel sees the request
    const host = request.headers.get('host');
    const protocol = request.headers.get('x-forwarded-proto') || 'https';
    const inferredUrl = `${protocol}://${host}`;

    return NextResponse.json({
        env: {
            NEXT_PUBLIC_APP_URL_raw: appUrlRaw || 'MISSING',
            NEXT_PUBLIC_APP_URL_normalized: appUrl || 'MISSING',
            GOOGLE_OAUTH_REDIRECT_URI_raw: redirectUriRaw || 'MISSING',
            GOOGLE_OAUTH_REDIRECT_URI_normalized: redirectUriConfigured || 'MISSING',
            GOOGLE_OAUTH_CLIENT_ID: clientIdStatus,
            NODE_ENV: process.env.NODE_ENV,
        },
        calculated: {
            canonical_redirect_uri_used_by_app: redirectUri,
        },
        request_headers: {
            host: host,
            x_forwarded_proto: protocol,
            inferred_url: inferredUrl,
            inferred_redirect_uri: `${inferredUrl}/api/auth/google/callback`
        },
        required_google_console_entries: {
            authorized_javascript_origins: ['https://app.operon.uk'],
            authorized_redirect_uris: ['https://app.operon.uk/api/auth/google/callback']
        },
        instructions: "Match Google Console to canonical_redirect_uri_used_by_app exactly (scheme, host, path, no trailing slash)."
    }, { status: 200 });
}
