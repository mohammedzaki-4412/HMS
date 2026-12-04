import { createHash, randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Generates sequential codes like PAT-001, PAT-006 or ENC-001, ENC-005
 * by inspecting the highest existing numeric suffix in the table.
 */
export async function generateNextSequentialCode(
  supabase: SupabaseClient,
  table: 'hms_patients' | 'hms_admissions',
  column: 'patient_code' | 'encounter_code',
  prefix: 'PAT' | 'ENC'
): Promise<string> {
  const { data, error } = await supabase.from(table).select(column);
  if (error || !data) {
    return `${prefix}-${Date.now().toString().slice(-4)}`;
  }

  let maxNum = 0;
  const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  for (const row of data as unknown as Record<string, string>[]) {
    const val = row[column];
    if (!val) continue;
    const match = regex.exec(val.trim());
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  const next = maxNum + 1;
  return `${prefix}-${String(next).padStart(3, '0')}`;
}

export function generateDischargeEventId(encounterCode: string): string {
  const cleanCode = encounterCode.replace(/[^a-zA-Z0-9-]/g, '').toUpperCase();
  const suffix = randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase();
  return `EVT-${cleanCode}-${suffix}`;
}

export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(record[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function computePayloadHash(payload: unknown): string {
  return createHash('sha256').update(stableStringify(payload)).digest('hex');
}
