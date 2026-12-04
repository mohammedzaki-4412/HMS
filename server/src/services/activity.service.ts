import { getSupabaseAdmin } from '../config/supabase.js';

export interface ActivityLogInput {
  actionType: string;
  entityType: string;
  entityId?: string | null;
  patientId?: string | null;
  admissionId?: string | null;
  actorName?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

export async function logActivity(input: ActivityLogInput): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    await supabase.from('hms_activity_logs').insert({
      action_type: input.actionType,
      entity_type: input.entityType,
      entity_id: input.entityId ?? null,
      patient_id: input.patientId ?? null,
      admission_id: input.admissionId ?? null,
      actor_name: input.actorName || 'Hospital Staff',
      summary: input.summary,
      metadata: input.metadata || {},
    });
  } catch {
    // Activity logging should never block clinical workflows.
  }
}

export async function listRecentActivity(limit = 20) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('hms_activity_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw error;
  }
  return data || [];
}
