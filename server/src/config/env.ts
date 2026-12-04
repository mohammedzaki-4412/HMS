import 'dotenv/config';

export interface AppConfig {
  port: number;
  clientOrigin: string;
  hospitalId: string;
  hospitalName: string;
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  dischargeBridgeBaseUrl: string;
  dischargeBridgeDischargePath: string;
  dischargeBridgeSecret: string;
  dischargeBridgeTimeoutMs: number;
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

function ensureLeadingSlash(path: string): string {
  return path.startsWith('/') ? path : `/${path}`;
}

export const env: AppConfig = {
  port: parsePositiveInt(process.env.PORT, 5001),
  clientOrigin: process.env.CLIENT_ORIGIN?.trim() || 'http://localhost:5174',
  hospitalId: process.env.HOSPITAL_ID?.trim() || 'HOSP-001',
  hospitalName: process.env.HOSPITAL_NAME?.trim() || 'Metro General Mock Hospital',
  supabaseUrl: process.env.SUPABASE_URL?.trim() || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '',
  dischargeBridgeBaseUrl: trimTrailingSlash(
    process.env.DISCHARGEBRIDGE_BASE_URL?.trim() || 'http://localhost:5000'
  ),
  dischargeBridgeDischargePath: ensureLeadingSlash(
    process.env.DISCHARGEBRIDGE_DISCHARGE_PATH?.trim() || '/api/integrations/hospital/discharge'
  ),
  dischargeBridgeSecret: process.env.DISCHARGEBRIDGE_INTEGRATION_SECRET?.trim() || '',
  dischargeBridgeTimeoutMs: parsePositiveInt(process.env.DISCHARGEBRIDGE_TIMEOUT_MS, 10000),
};

export function getDischargeBridgeEndpoint(): string {
  return `${env.dischargeBridgeBaseUrl}${env.dischargeBridgeDischargePath}`;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    env.supabaseUrl &&
      env.supabaseServiceRoleKey &&
      !env.supabaseUrl.includes('your-project') &&
      !env.supabaseServiceRoleKey.includes('your-supabase')
  );
}
