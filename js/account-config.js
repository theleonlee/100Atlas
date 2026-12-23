// Only the public backend URL belongs in the website.
const ATLAS_ACCOUNT_URL = location.hostname === '127.0.0.1'
    ? 'http://127.0.0.1:8780'
    : 'https://100atlas-account.100-tlas.workers.dev';
