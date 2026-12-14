import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import * as railkitSdk from 'railkit';
import { createBridgeApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const bridgeRoot = path.resolve(__dirname, '..');
const workspaceRoot = path.resolve(bridgeRoot, '..');

for (const candidate of [
    path.join(bridgeRoot, '.env'),
    path.join(workspaceRoot, '.env'),
    path.join(workspaceRoot, 'train-booking-system', '.env')
]) {
    if (fs.existsSync(candidate)) {
        dotenv.config({ path: candidate, override: false });
    }
}

const apiKey = (process.env.RAILKIT_API_KEY || '').trim();
const internalToken = (process.env.RAILKIT_INTERNAL_TOKEN || '').trim();
const port = Number(process.env.PORT || 3001);

let sdkConfigured = false;
if (apiKey) {
    railkitSdk.configure(apiKey);
    sdkConfigured = true;
}

const app = createBridgeApp({
    sdk: railkitSdk,
    internalToken,
    isConfigured: () => sdkConfigured
});

app.listen(port, '127.0.0.1', () => {
    console.log(`railkit-bridge listening on http://127.0.0.1:${port} (SDK configured: ${sdkConfigured})`);
});
