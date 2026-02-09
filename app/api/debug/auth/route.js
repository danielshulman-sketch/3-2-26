import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request) {
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/$/, '');
    const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;

    // Check if client ID is set and mask it partially for security if shared
    const clientIdStatus = clientId
        ? `${clientId.substring(0, 15)}...${clientId.substring(clientId.length - 10)}`
        : 'MISSING';

    const redirectUri = `${appUrl}/api/auth/google/callback`;

    // Also check host header to see how Vercel sees the request
    const host = request.headers.get('host');
    const protocol = request.headers.get('x-forwarded-proto') || 'http';
    const inferredUrl = `${protocol}://${host}`;

    return NextResponse.json({
        env: {
            NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
            GOOGLE_OAUTH_CLIENT_ID: clientIdStatus,
            NODE_ENV: process.env.NODE_ENV,
        },
        calculated: {
            appUrl_cleaned: appUrl,
            redirect_uri: redirectUri,
        },
        request_headers: {
            host: host,
            x_forwarded_proto: protocol,
            inferred_url: inferredUrl,
            inferred_redirect_uri: `${inferredUrl}/api/auth/google/callback`
        },
        instructions: "Compare the 'calculated.redirect_uri' with exactly what is in your Google Cloud Console."
    }, { status: 200 });
}
