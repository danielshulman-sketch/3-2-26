const fs = require('fs');
const path = require('path');

console.log('START_VERIFICATION');

const envLocalPath = path.resolve(process.cwd(), '.env.local');
let appUrl = '';
let clientId = '';

if (fs.existsSync(envLocalPath)) {
    const content = fs.readFileSync(envLocalPath, 'utf8');
    const lines = content.split('\n');
    for (const line of lines) {
        if (line.startsWith('NEXT_PUBLIC_APP_URL=')) {
            appUrl = line.split('=')[1].trim();
        }
        if (line.startsWith('GOOGLE_OAUTH_CLIENT_ID=')) {
            clientId = line.split('=')[1].trim();
        }
    }
} else {
    console.log('ENV_LOCAL_NOT_FOUND');
}

console.log('APP_URL:' + appUrl);
console.log('CLIENT_ID_PRESENT:' + (clientId ? 'YES' : 'NO'));
if (clientId) {
    console.log('CLIENT_ID_PREFIX:' + clientId.substring(0, 10));
}

const cleanAppUrl = (appUrl || '').replace(/\/$/, '');
console.log('REDIRECT_URI:' + cleanAppUrl + '/api/auth/google/callback');
console.log('END_VERIFICATION');
