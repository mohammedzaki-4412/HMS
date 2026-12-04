import { createApp } from './app.js';
import { env, getDischargeBridgeEndpoint, isSupabaseConfigured } from './config/env.js';

const app = createApp();

app.listen(env.port, () => {
  console.log(`[Mock HMS Server] Listening on http://localhost:${env.port}`);
  console.log(`[Mock HMS Server] Hospital ID: ${env.hospitalId} (${env.hospitalName})`);
  console.log(
    `[Mock HMS Server] Supabase configured: ${isSupabaseConfigured() ? 'YES' : 'NO (set server/.env)'}`
  );
  console.log(
    `[Mock HMS Server] DischargeBridge target: ${getDischargeBridgeEndpoint()} (secret ${
      env.dischargeBridgeSecret ? 'configured' : 'NOT configured'
    })`
  );
});
