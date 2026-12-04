import { env, getDischargeBridgeEndpoint } from '../config/env.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import type {
  AdmissionRecord,
  ConsentStatus,
  DiagnosisRecord,
  DischargeSummaryRecord,
  DischargeTransferRecord,
  LabReportRecord,
  PatientRecord,
  PrescriptionRecord,
} from '../types/hms.js';
import { computePayloadHash, generateDischargeEventId } from '../utils/codes.js';
import { HttpError, throwIfSupabaseError } from '../utils/errors.js';
import { logActivity } from './activity.service.js';
import {
  buildDischargeBridgePayload,
  sendDischargeToDischargeBridge,
} from './dischargeBridge.service.js';

interface DischargeContext {
  admission: AdmissionRecord;
  patient: PatientRecord;
  diagnoses: DiagnosisRecord[];
  prescriptions: PrescriptionRecord[];
  labReports: LabReportRecord[];
  dischargeSummary: DischargeSummaryRecord | null;
  transfers: DischargeTransferRecord[];
}

async function loadDischargeContext(admissionId: string): Promise<DischargeContext> {
  const supabase = getSupabaseAdmin();

  const { data: admission, error: admErr } = await supabase
    .from('hms_admissions')
    .select('*')
    .eq('id', admissionId)
    .maybeSingle();

  throwIfSupabaseError(admErr, 'Failed to load admission');
  if (!admission) {
    throw new HttpError(404, 'ADMISSION_NOT_FOUND', 'Admission encounter not found.');
  }

  const [patientRes, diagRes, rxRes, labRes, sumRes, transferRes] = await Promise.all([
    supabase.from('hms_patients').select('*').eq('id', admission.patient_id).single(),
    supabase
      .from('hms_diagnoses')
      .select('*')
      .eq('admission_id', admissionId)
      .order('diagnosed_at', { ascending: false }),
    supabase
      .from('hms_prescriptions')
      .select('*')
      .eq('admission_id', admissionId)
      .order('created_at', { ascending: true }),
    supabase
      .from('hms_lab_reports')
      .select('*')
      .eq('admission_id', admissionId)
      .order('recorded_at', { ascending: false }),
    supabase
      .from('hms_discharge_summaries')
      .select('*')
      .eq('admission_id', admissionId)
      .maybeSingle(),
    supabase
      .from('hms_discharge_transfers')
      .select('*')
      .eq('admission_id', admissionId)
      .order('attempted_at', { ascending: false }),
  ]);

  throwIfSupabaseError(patientRes.error, 'Failed to load patient');
  throwIfSupabaseError(diagRes.error, 'Failed to load diagnoses');
  throwIfSupabaseError(rxRes.error, 'Failed to load prescriptions');
  throwIfSupabaseError(labRes.error, 'Failed to load lab reports');
  throwIfSupabaseError(sumRes.error, 'Failed to load discharge summary');
  throwIfSupabaseError(transferRes.error, 'Failed to load transfer history');

  return {
    admission: admission as AdmissionRecord,
    patient: patientRes.data as PatientRecord,
    diagnoses: (diagRes.data || []) as DiagnosisRecord[],
    prescriptions: (rxRes.data || []) as PrescriptionRecord[],
    labReports: (labRes.data || []) as LabReportRecord[],
    dischargeSummary: (sumRes.data || null) as DischargeSummaryRecord | null,
    transfers: (transferRes.data || []) as DischargeTransferRecord[],
  };
}

export async function getDischargePreview(admissionId: string) {
  const ctx = await loadDischargeContext(admissionId);
  const succeededTransfer = ctx.transfers.find((t) => t.status === 'succeeded') || null;
  const pendingTransfer = ctx.transfers.find((t) => t.status === 'pending') || null;
  const latestTransfer = ctx.transfers[0] || null;

  const missingRequirements: string[] = [];
  if (ctx.diagnoses.length === 0) {
    missingRequirements.push('At least one diagnosis must be recorded.');
  }
  if (!ctx.dischargeSummary || (!ctx.dischargeSummary.summary_text && !ctx.dischargeSummary.document_url)) {
    missingRequirements.push('Discharge summary is required.');
  }
  if (!ctx.dischargeSummary || ctx.dischargeSummary.consent_status !== 'granted') {
    missingRequirements.push('Patient consent status must be "granted" for DischargeBridge transfer.');
  }

  const previewPayload = ctx.dischargeSummary
    ? buildDischargeBridgePayload({
        eventId:
          succeededTransfer?.event_id ||
          `EVT-${ctx.admission.encounter_code}-PREVIEW`,
        patient: ctx.patient,
        admission: ctx.admission,
        diagnoses: ctx.diagnoses,
        prescriptions: ctx.prescriptions,
        labReports: ctx.labReports,
        dischargeSummary: ctx.dischargeSummary,
        dischargeDateIso: ctx.admission.discharge_date || new Date().toISOString(),
      })
    : null;

  return {
    admission: ctx.admission,
    patient: ctx.patient,
    diagnoses: ctx.diagnoses,
    prescriptions: ctx.prescriptions,
    lab_reports: ctx.labReports,
    discharge_summary: ctx.dischargeSummary,
    transfers: ctx.transfers,
    already_transferred: Boolean(succeededTransfer),
    transfer_in_progress: Boolean(pendingTransfer),
    latest_transfer: latestTransfer,
    target_endpoint: getDischargeBridgeEndpoint(),
    hospital_id: env.hospitalId,
    ready_for_transfer:
      missingRequirements.length === 0 &&
      !succeededTransfer &&
      !pendingTransfer &&
      ctx.admission.status !== 'cancelled',
    missing_requirements: missingRequirements,
    payload_preview: previewPayload,
  };
}

export async function executeDischargeAndTransfer(
  admissionId: string,
  options: {
    discharge_date?: string;
    follow_up_date?: string | null;
    consent_status?: ConsentStatus;
    consent_recorded_by?: string | null;
    performed_by?: string;
  } = {}
) {
  const supabase = getSupabaseAdmin();
  const ctx = await loadDischargeContext(admissionId);

  if (ctx.admission.status === 'cancelled') {
    throw new HttpError(400, 'ADMISSION_CANCELLED', 'Cancelled encounters cannot be discharged.');
  }

  // Duplicate guard 1: Check existing succeeded or pending transfer
  const existingSucceeded = ctx.transfers.find((t) => t.status === 'succeeded');
  if (existingSucceeded) {
    throw new HttpError(
      409,
      'DUPLICATE_DISCHARGE_TRANSFER',
      `Encounter ${ctx.admission.encounter_code} was already transferred to DischargeBridge (Event ID: ${existingSucceeded.event_id}). Duplicate transfers are blocked.`
    );
  }

  const existingPending = ctx.transfers.find((t) => t.status === 'pending');
  if (existingPending) {
    throw new HttpError(
      409,
      'TRANSFER_IN_PROGRESS',
      `A DischargeBridge transfer for ${ctx.admission.encounter_code} is already in progress.`
    );
  }

  if (!ctx.dischargeSummary) {
    throw new HttpError(
      400,
      'DISCHARGE_SUMMARY_REQUIRED',
      'Please save a discharge summary before discharging and transferring to DischargeBridge.'
    );
  }

  // Update follow-up date or consent status if provided in the final confirmation step
  let summary = ctx.dischargeSummary;
  const nowIso = new Date().toISOString();
  const needsSummaryPatch =
    (options.follow_up_date !== undefined &&
      (options.follow_up_date ? options.follow_up_date.slice(0, 10) : null) !==
        summary.follow_up_date) ||
    (options.consent_status !== undefined && options.consent_status !== summary.consent_status);

  if (needsSummaryPatch) {
    const nextConsentStatus = options.consent_status ?? summary.consent_status;
    const consentChanged =
      options.consent_status !== undefined && options.consent_status !== summary.consent_status;
    const { data: updatedSummary, error: sumUpdateErr } = await supabase
      .from('hms_discharge_summaries')
      .update({
        follow_up_date:
          options.follow_up_date !== undefined
            ? options.follow_up_date
              ? options.follow_up_date.slice(0, 10)
              : null
            : summary.follow_up_date,
        consent_status: nextConsentStatus,
        consent_recorded_at: consentChanged ? nowIso : summary.consent_recorded_at || nowIso,
        consent_recorded_by:
          options.consent_recorded_by ?? options.performed_by ?? summary.consent_recorded_by,
        updated_at: nowIso,
      })
      .eq('id', summary.id)
      .select('*')
      .single();

    throwIfSupabaseError(sumUpdateErr, 'Failed to update discharge summary consent/follow-up');
    summary = updatedSummary as DischargeSummaryRecord;
  }

  if (summary.consent_status !== 'granted') {
    throw new HttpError(
      422,
      'CONSENT_REQUIRED',
      `Patient consent status is "${summary.consent_status}". Granted consent is required before transferring records to DischargeBridge.`
    );
  }

  const dischargeDateIso =
    options.discharge_date
      ? new Date(options.discharge_date).toISOString()
      : ctx.admission.discharge_date || nowIso;

  // Build candidate payload first (with deterministic hash excluding event_id) to check retry idempotency
  const basePayloadWithoutEvent = buildDischargeBridgePayload({
    eventId: 'HASH_PLACEHOLDER',
    patient: ctx.patient,
    admission: ctx.admission,
    diagnoses: ctx.diagnoses,
    prescriptions: ctx.prescriptions,
    labReports: ctx.labReports,
    dischargeSummary: summary,
    dischargeDateIso,
  });

  const { event_id: _ignored, ...restForHash } = basePayloadWithoutEvent;
  const contentHash = computePayloadHash(restForHash);

  // Reuse the previous event_id ONLY when recovering from a timeout with identical payload
  // (so DischargeBridge's idempotency deduplicates if the timed-out call succeeded server-side).
  // Otherwise, generate a fresh unique event_id to preserve a clean per-attempt audit row.
  const latestFailed = ctx.transfers.find((t) => t.status === 'failed');
  const shouldReuseTimedOutEvent = Boolean(
    latestFailed &&
      latestFailed.error_code === 'DISCHARGEBRIDGE_TIMEOUT' &&
      latestFailed.payload_hash === contentHash
  );
  const eventId = shouldReuseTimedOutEvent
    ? latestFailed!.event_id
    : generateDischargeEventId(ctx.admission.encounter_code);

  const finalPayload = {
    ...basePayloadWithoutEvent,
    event_id: eventId,
  };

  const endpoint = getDischargeBridgeEndpoint();

  // Atomically claim the pending transfer slot (DB unique index prevents race-condition duplicates)
  let transferRow: { id: string } | null = null;
  if (shouldReuseTimedOutEvent && latestFailed) {
    const { data: updatedRow, error: reuseErr } = await supabase
      .from('hms_discharge_transfers')
      .update({
        status: 'pending',
        target_endpoint: endpoint,
        payload_snapshot: finalPayload,
        http_status: null,
        response_payload: null,
        error_code: null,
        error_message: null,
        attempted_at: nowIso,
        completed_at: null,
      })
      .eq('id', latestFailed.id)
      .eq('status', 'failed')
      .select('id')
      .maybeSingle();

    throwIfSupabaseError(reuseErr, 'Failed to re-initialize timed-out discharge transfer');
    if (!updatedRow) {
      throw new HttpError(
        409,
        'DUPLICATE_DISCHARGE_TRANSFER',
        `A transfer for encounter ${ctx.admission.encounter_code} is already active or completed.`
      );
    }
    transferRow = updatedRow;
  } else {
    const { data: insertedRow, error: insertTransferErr } = await supabase
      .from('hms_discharge_transfers')
      .insert({
        admission_id: admissionId,
        patient_id: ctx.patient.id,
        event_id: eventId,
        hospital_id: finalPayload.hospital_id,
        target_endpoint: endpoint,
        status: 'pending',
        payload_hash: contentHash,
        payload_snapshot: finalPayload,
        attempted_at: nowIso,
      })
      .select('id')
      .single();

    if (insertTransferErr) {
      if (insertTransferErr.code === '23505') {
        throw new HttpError(
          409,
          'DUPLICATE_DISCHARGE_TRANSFER',
          `A transfer for encounter ${ctx.admission.encounter_code} is already active or completed.`
        );
      }
      throwIfSupabaseError(insertTransferErr, 'Failed to initialize discharge transfer record');
    }
    transferRow = insertedRow;
  }

  // Mark patient locally discharged in HMS
  if (ctx.admission.status !== 'discharged') {
    const { error: admUpdateErr } = await supabase
      .from('hms_admissions')
      .update({
        status: 'discharged',
        discharge_date: dischargeDateIso,
        updated_at: nowIso,
      })
      .eq('id', admissionId);

    throwIfSupabaseError(admUpdateErr, 'Failed to update admission discharge status');
  }

  // Dispatch to DischargeBridge
  const bridgeResult = await sendDischargeToDischargeBridge(finalPayload);
  const completedAt = new Date().toISOString();

  const { data: updatedTransfer, error: updateTransferErr } = await supabase
    .from('hms_discharge_transfers')
    .update({
      status: bridgeResult.succeeded ? 'succeeded' : 'failed',
      http_status: bridgeResult.httpStatus,
      response_payload: bridgeResult.responseBody,
      recovery_case_id: bridgeResult.recoveryCaseId,
      recovery_case_code: bridgeResult.recoveryCaseCode,
      error_code: bridgeResult.errorCode,
      error_message: bridgeResult.errorMessage,
      completed_at: completedAt,
    })
    .eq('id', transferRow!.id)
    .select('*')
    .single();

  throwIfSupabaseError(updateTransferErr, 'Failed to record discharge transfer outcome');

  await logActivity({
    actionType: bridgeResult.succeeded
      ? 'discharge_transferred'
      : 'discharge_transfer_failed',
    entityType: 'discharge_transfer',
    entityId: updatedTransfer.id,
    patientId: ctx.patient.id,
    admissionId,
    actorName: options.performed_by || 'Hospital Staff',
    summary: bridgeResult.succeeded
      ? `Discharged ${ctx.patient.full_name} (${ctx.admission.encounter_code}) and transferred to DischargeBridge${
          bridgeResult.recoveryCaseCode ? ` (${bridgeResult.recoveryCaseCode})` : ''
        }`
      : `Discharged ${ctx.patient.full_name} (${ctx.admission.encounter_code}) locally, but DischargeBridge transfer failed: ${bridgeResult.errorMessage}`,
    metadata: {
      event_id: eventId,
      http_status: bridgeResult.httpStatus,
      recovery_case_id: bridgeResult.recoveryCaseId,
    },
  });

  return {
    discharged: true,
    transfer_succeeded: bridgeResult.succeeded,
    transfer: updatedTransfer,
    payload: finalPayload,
  };
}

export async function listAllTransfers() {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from('hms_discharge_transfers')
    .select(
      '*, hms_patients(id, patient_code, full_name, age, gender, phone, email), hms_admissions(id, encounter_code, department, attending_doctor, admission_date, discharge_date, status)'
    )
    .order('attempted_at', { ascending: false });

  throwIfSupabaseError(error, 'Failed to load DischargeBridge transfers');

  const transfers = data || [];
  return {
    summary: {
      total: transfers.length,
      succeeded: transfers.filter((t) => t.status === 'succeeded').length,
      failed: transfers.filter((t) => t.status === 'failed').length,
      pending: transfers.filter((t) => t.status === 'pending').length,
    },
    transfers,
  };
}

export async function listAllDischarges() {
  const supabase = getSupabaseAdmin();

  const { data: admissions, error } = await supabase
    .from('hms_admissions')
    .select(
      '*, hms_patients(id, patient_code, full_name, age, gender, phone, email), hms_diagnoses(*), hms_prescriptions(*), hms_lab_reports(*), hms_discharge_summaries(*), hms_discharge_transfers(*)'
    )
    .in('status', ['admitted', 'under_observation', 'ready_for_discharge', 'discharged'])
    .order('updated_at', { ascending: false });

  throwIfSupabaseError(error, 'Failed to list discharge queue');

  return (admissions || []).map((row) => {
    const transfers = (row.hms_discharge_transfers || []).sort(
      (a: { attempted_at: string }, b: { attempted_at: string }) =>
        Date.parse(b.attempted_at) - Date.parse(a.attempted_at)
    );
    const summaries = Array.isArray(row.hms_discharge_summaries)
      ? row.hms_discharge_summaries
      : row.hms_discharge_summaries
        ? [row.hms_discharge_summaries]
        : [];
    return {
      ...row,
      discharge_summary: summaries[0] || null,
      transfers,
      latest_transfer: transfers[0] || null,
    };
  });
}
