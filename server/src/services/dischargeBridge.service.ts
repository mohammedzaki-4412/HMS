import { env, getDischargeBridgeEndpoint } from '../config/env.js';
import type {
  DiagnosisRecord,
  DischargeBridgePayload,
  DischargeSummaryRecord,
  LabReportRecord,
  PatientRecord,
  PrescriptionRecord,
  AdmissionRecord,
} from '../types/hms.js';

export interface BuildPayloadInput {
  eventId: string;
  hospitalId?: string;
  patient: PatientRecord;
  admission: AdmissionRecord;
  diagnoses: DiagnosisRecord[];
  prescriptions: PrescriptionRecord[];
  labReports: LabReportRecord[];
  dischargeSummary: DischargeSummaryRecord;
  dischargeDateIso: string;
}

function toIsoDateOnly(value: string | null | undefined): string {
  if (!value) return new Date().toISOString().slice(0, 10);
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString().slice(0, 10);
  return parsed.toISOString().slice(0, 10);
}

function formatSummaryText(summary: DischargeSummaryRecord): string | null {
  const sections: string[] = [];
  if (summary.summary_text?.trim()) {
    sections.push(summary.summary_text.trim());
  }
  if (summary.hospital_course?.trim()) {
    sections.push(`Hospital Course: ${summary.hospital_course.trim()}`);
  }
  if (summary.condition_at_discharge?.trim()) {
    sections.push(`Condition at Discharge: ${summary.condition_at_discharge.trim()}`);
  }
  if (summary.diet_instructions?.trim()) {
    sections.push(`Diet Instructions: ${summary.diet_instructions.trim()}`);
  }
  if (summary.activity_instructions?.trim()) {
    sections.push(`Activity Instructions: ${summary.activity_instructions.trim()}`);
  }
  if (summary.warning_signs?.trim()) {
    sections.push(`Warning Signs (Seek Urgent Care): ${summary.warning_signs.trim()}`);
  }
  return sections.length > 0 ? sections.join('\n\n') : null;
}

/**
 * Maps internal HMS structured clinical records into the exact DischargeBridge webhook contract.
 */
export function buildDischargeBridgePayload(input: BuildPayloadInput): DischargeBridgePayload {
  const primaryDiagnosis =
    input.diagnoses.find((d) => d.diagnosis_type === 'primary') || input.diagnoses[0] || null;

  const activeMeds = input.prescriptions.filter((p) => p.status !== 'discontinued');

  const diagnosisLabel = primaryDiagnosis
    ? primaryDiagnosis.icd_code
      ? `${primaryDiagnosis.diagnosis_name} (${primaryDiagnosis.icd_code})`
      : primaryDiagnosis.diagnosis_name
    : input.admission.chief_complaint || null;

  return {
    event_id: input.eventId,
    event_type: 'patient.discharged',
    hospital_id: input.hospitalId || env.hospitalId,
    patient: {
      external_patient_id: input.patient.patient_code,
      name: input.patient.full_name,
      age: input.patient.age ?? null,
      email: input.patient.email || null,
      phone: input.patient.phone || null,
    },
    encounter: {
      external_encounter_id: input.admission.encounter_code,
      diagnosis: diagnosisLabel,
      discharge_date: toIsoDateOnly(input.dischargeDateIso),
    },
    medications: activeMeds.map((med) => ({
      name: med.medication_name,
      strength: med.strength || null,
      dose: med.dosage || null,
      frequency: med.frequency || null,
      duration: med.duration || null,
      instructions: med.instructions || null,
      source_text: [med.medication_name, med.strength, med.dosage, med.frequency, med.duration]
        .filter(Boolean)
        .join(' '),
    })),
    lab_reports: input.labReports.map((lab) => ({
      test_name: lab.test_name,
      result: lab.result_value || null,
      unit: lab.unit || null,
      reference_range: lab.reference_range || null,
      status: lab.status || null,
      recorded_at: lab.recorded_at || null,
      notes: lab.notes || null,
    })),
    discharge_summary: {
      text: formatSummaryText(input.dischargeSummary),
      document_url: input.dischargeSummary.document_url || null,
    },
    follow_up_date: input.dischargeSummary.follow_up_date
      ? toIsoDateOnly(input.dischargeSummary.follow_up_date)
      : null,
    consent: {
      status: input.dischargeSummary.consent_status,
      recorded_at: input.dischargeSummary.consent_recorded_at || new Date().toISOString(),
    },
  };
}

export interface DischargeBridgeSendResult {
  succeeded: boolean;
  httpStatus: number | null;
  responseBody: Record<string, unknown> | null;
  recoveryCaseId: string | null;
  recoveryCaseCode: string | null;
  errorCode: string | null;
  errorMessage: string | null;
}

export interface HttpFetcher {
  (url: string, init: RequestInit): Promise<Response>;
}

/**
 * Dispatches the discharge payload to DischargeBridge and never reports success
 * unless DischargeBridge confirms receipt with a 2xx response and `success: true`.
 */
export async function sendDischargeToDischargeBridge(
  payload: DischargeBridgePayload,
  fetcher: HttpFetcher = fetch
): Promise<DischargeBridgeSendResult> {
  const endpoint = getDischargeBridgeEndpoint();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-hospital-id': payload.hospital_id,
  };

  if (env.dischargeBridgeSecret) {
    headers['x-hospital-secret'] = env.dischargeBridgeSecret;
  }

  try {
    const response = await fetcher(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(env.dischargeBridgeTimeoutMs),
    });

    const rawText = await response.text();
    let parsedJson: Record<string, unknown> | null = null;
    if (rawText) {
      try {
        parsedJson = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        parsedJson = { raw_response: rawText };
      }
    }

    if (response.ok && parsedJson && parsedJson.success === true) {
      return {
        succeeded: true,
        httpStatus: response.status,
        responseBody: parsedJson,
        recoveryCaseId:
          typeof parsedJson.recovery_case_id === 'string' ? parsedJson.recovery_case_id : null,
        recoveryCaseCode:
          typeof parsedJson.recovery_case_code === 'string'
            ? parsedJson.recovery_case_code
            : null,
        errorCode: null,
        errorMessage: null,
      };
    }

    const nestedError =
      parsedJson && typeof parsedJson.error === 'object' && parsedJson.error !== null
        ? (parsedJson.error as Record<string, unknown>)
        : null;

    const errorCode =
      (nestedError && typeof nestedError.code === 'string' && nestedError.code) ||
      `HTTP_${response.status}`;

    const errorMessage =
      (nestedError && typeof nestedError.message === 'string' && nestedError.message) ||
      (parsedJson && typeof parsedJson.message === 'string' && parsedJson.message) ||
      `DischargeBridge returned HTTP ${response.status}.`;

    return {
      succeeded: false,
      httpStatus: response.status,
      responseBody: parsedJson,
      recoveryCaseId: null,
      recoveryCaseCode: null,
      errorCode,
      errorMessage,
    };
  } catch (err) {
    const error = err as Error & { name?: string; cause?: { code?: string } };
    const isTimeout = error.name === 'TimeoutError' || error.name === 'AbortError';

    return {
      succeeded: false,
      httpStatus: null,
      responseBody: null,
      recoveryCaseId: null,
      recoveryCaseCode: null,
      errorCode: isTimeout ? 'DISCHARGEBRIDGE_TIMEOUT' : 'DISCHARGEBRIDGE_UNREACHABLE',
      errorMessage: isTimeout
        ? `DischargeBridge request timed out after ${env.dischargeBridgeTimeoutMs}ms.`
        : `Unable to reach DischargeBridge at ${endpoint}: ${error.message}`,
    };
  }
}
