import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import {
  buildDischargeBridgePayload,
  sendDischargeToDischargeBridge,
} from '../services/dischargeBridge.service.js';
import {
  createAdmissionSchema,
  createPatientSchema,
  createPrescriptionSchema,
  upsertDischargeSummarySchema,
} from '../validators/hms.validators.js';

test('buildDischargeBridgePayload maps HMS records to exact DischargeBridge contract', () => {
  const payload = buildDischargeBridgePayload({
    eventId: 'EVT-ENC-001-TEST',
    hospitalId: 'HOSP-001',
    patient: {
      id: 'pat-uuid',
      patient_code: 'PAT-001',
      full_name: 'Ravi Kumar',
      date_of_birth: '1964-05-14',
      age: 62,
      gender: 'Male',
      email: 'ravi.kumar@example.test',
      phone: '9000000101',
      address: 'Bengaluru',
      blood_group: 'O+',
      emergency_contact_name: null,
      emergency_contact_phone: null,
      allergies: null,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    },
    admission: {
      id: 'adm-uuid',
      encounter_code: 'ENC-001',
      patient_id: 'pat-uuid',
      admission_date: '2026-12-01T09:00:00.000Z',
      discharge_date: null,
      department: 'General Surgery',
      attending_doctor: 'Dr. Priya Menon',
      ward_bed: 'Ward B',
      chief_complaint: 'Abdominal pain',
      status: 'ready_for_discharge',
      created_at: '2026-12-01T09:00:00.000Z',
      updated_at: '2026-12-03T09:00:00.000Z',
    },
    diagnoses: [
      {
        id: 'diag-1',
        patient_id: 'pat-uuid',
        admission_id: 'adm-uuid',
        diagnosis_name: 'Post-operative abdominal surgery recovery',
        icd_code: 'K80.20',
        diagnosis_type: 'primary',
        clinical_notes: null,
        diagnosed_by: 'Dr. Priya Menon',
        diagnosed_at: '2026-12-01T12:00:00.000Z',
        created_at: '2026-12-01T12:00:00.000Z',
      },
    ],
    prescriptions: [
      {
        id: 'rx-1',
        patient_id: 'pat-uuid',
        admission_id: 'adm-uuid',
        medication_name: 'Cefuroxime',
        strength: '500 mg',
        dosage: '1 tablet',
        frequency: 'Twice daily',
        duration: '5 days',
        instructions: 'Take after meals.',
        prescribed_by: 'Dr. Priya Menon',
        status: 'active',
        created_at: '2026-12-02T10:00:00.000Z',
      },
      {
        id: 'rx-2',
        patient_id: 'pat-uuid',
        admission_id: 'adm-uuid',
        medication_name: 'Old Painkiller',
        strength: '100 mg',
        dosage: '1 tablet',
        frequency: 'Once',
        duration: '1 day',
        instructions: null,
        prescribed_by: 'Dr. Priya Menon',
        status: 'discontinued',
        created_at: '2026-12-01T10:00:00.000Z',
      },
    ],
    labReports: [
      {
        id: 'lab-1',
        patient_id: 'pat-uuid',
        admission_id: 'adm-uuid',
        test_name: 'Hemoglobin',
        result_value: '12.8',
        unit: 'g/dL',
        reference_range: '12.0 - 16.0',
        status: 'normal',
        recorded_at: '2026-12-02T08:00:00.000Z',
        notes: 'Stable',
        attachment_name: null,
        created_at: '2026-12-02T08:00:00.000Z',
      },
    ],
    dischargeSummary: {
      id: 'sum-1',
      patient_id: 'pat-uuid',
      admission_id: 'adm-uuid',
      summary_text: 'Discharged in stable condition.',
      hospital_course: 'Uncomplicated recovery.',
      condition_at_discharge: 'Stable',
      diet_instructions: 'Low-fat soft diet.',
      activity_instructions: 'Avoid lifting > 5 kg.',
      warning_signs: 'Fever > 38.5 C.',
      document_url: null,
      follow_up_date: '2026-12-10',
      consent_status: 'granted',
      consent_recorded_at: '2026-12-03T10:00:00.000Z',
      consent_recorded_by: 'Dr. Priya Menon',
      prepared_by: 'Dr. Priya Menon',
      created_at: '2026-12-03T10:00:00.000Z',
      updated_at: '2026-12-03T10:00:00.000Z',
    },
    dischargeDateIso: '2026-12-03T11:00:00.000Z',
  });

  assert.equal(payload.event_id, 'EVT-ENC-001-TEST');
  assert.equal(payload.event_type, 'patient.discharged');
  assert.equal(payload.hospital_id, 'HOSP-001');
  assert.equal(payload.patient.external_patient_id, 'PAT-001');
  assert.equal(payload.encounter.external_encounter_id, 'ENC-001');
  assert.equal(payload.encounter.discharge_date, '2026-12-03');
  assert.equal(payload.medications.length, 1);
  assert.equal(payload.medications[0].name, 'Cefuroxime');
  assert.equal(payload.lab_reports.length, 1);
  assert.equal(payload.lab_reports[0].result, '12.8');
  assert.equal(payload.follow_up_date, '2026-12-10');
  assert.equal(payload.consent.status, 'granted');
  assert.ok(payload.discharge_summary.text?.includes('Discharged in stable condition.'));
});

test('sendDischargeToDischargeBridge handles 201 confirmation and 422 errors properly', async () => {
  let receivedSecret: string | undefined;
  let receivedHospitalId: string | undefined;
  let nextStatus = 201;

  const mockServer = http.createServer((req, res) => {
    receivedSecret = req.headers['x-hospital-secret'] as string | undefined;
    receivedHospitalId = req.headers['x-hospital-id'] as string | undefined;

    res.setHeader('Content-Type', 'application/json');
    if (nextStatus === 201) {
      res.statusCode = 201;
      res.end(
        JSON.stringify({
          success: true,
          event_id: 'EVT-TEST-1',
          recovery_case_id: 'case-uuid-1',
          recovery_case_code: 'REC-ENC-001-ABCD',
          status: 'received',
        })
      );
      return;
    }

    res.statusCode = 422;
    res.end(
      JSON.stringify({
        error: {
          code: 'CONSENT_REQUIRED',
          message: 'Patient consent must be granted.',
        },
      })
    );
  });

  await new Promise<void>((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
  const address = mockServer.address() as { port: number };
  const originalBase = env.dischargeBridgeBaseUrl;
  const originalSecret = env.dischargeBridgeSecret;

  try {
    env.dischargeBridgeBaseUrl = `http://127.0.0.1:${address.port}`;
    env.dischargeBridgeSecret = 'test-secret-123';

    const samplePayload = buildDischargeBridgePayload({
      eventId: 'EVT-TEST-1',
      patient: {
        id: 'p1',
        patient_code: 'PAT-001',
        full_name: 'Ravi Kumar',
        date_of_birth: null,
        age: 62,
        gender: 'Male',
        email: null,
        phone: null,
        address: null,
        blood_group: 'O+',
        emergency_contact_name: null,
        emergency_contact_phone: null,
        allergies: null,
        created_at: '',
        updated_at: '',
      },
      admission: {
        id: 'a1',
        encounter_code: 'ENC-001',
        patient_id: 'p1',
        admission_date: '2026-12-01T00:00:00Z',
        discharge_date: null,
        department: 'Surgery',
        attending_doctor: 'Dr. Test',
        ward_bed: null,
        chief_complaint: null,
        status: 'ready_for_discharge',
        created_at: '',
        updated_at: '',
      },
      diagnoses: [],
      prescriptions: [],
      labReports: [],
      dischargeSummary: {
        id: 's1',
        patient_id: 'p1',
        admission_id: 'a1',
        summary_text: 'Stable discharge summary text.',
        hospital_course: null,
        condition_at_discharge: null,
        diet_instructions: null,
        activity_instructions: null,
        warning_signs: null,
        document_url: null,
        follow_up_date: '2026-12-10',
        consent_status: 'granted',
        consent_recorded_at: '2026-12-03T10:00:00Z',
        consent_recorded_by: 'Dr. Test',
        prepared_by: 'Dr. Test',
        created_at: '',
        updated_at: '',
      },
      dischargeDateIso: '2026-12-03T10:00:00Z',
    });

    const okResult = await sendDischargeToDischargeBridge(samplePayload);
    assert.equal(okResult.succeeded, true);
    assert.equal(okResult.httpStatus, 201);
    assert.equal(okResult.recoveryCaseCode, 'REC-ENC-001-ABCD');
    assert.equal(receivedSecret, 'test-secret-123');
    assert.equal(receivedHospitalId, 'HOSP-001');

    nextStatus = 422;
    const failResult = await sendDischargeToDischargeBridge(samplePayload);
    assert.equal(failResult.succeeded, false);
    assert.equal(failResult.httpStatus, 422);
    assert.equal(failResult.errorCode, 'CONSENT_REQUIRED');
  } finally {
    env.dischargeBridgeBaseUrl = originalBase;
    env.dischargeBridgeSecret = originalSecret;
    mockServer.close();
  }
});

test('Zod validators enforce clinical input integrity', () => {
  const validPatient = createPatientSchema.safeParse({
    full_name: 'Aarav Mehta',
    age: 45,
    gender: 'Male',
    email: 'aarav@example.test',
  });
  assert.equal(validPatient.success, true);

  const invalidPatient = createPatientSchema.safeParse({
    full_name: '',
    gender: 'InvalidGender',
  });
  assert.equal(invalidPatient.success, false);

  const invalidAdmission = createAdmissionSchema.safeParse({
    patient_id: 'not-a-uuid',
    department: 'Cardiology',
    attending_doctor: 'Dr. Rao',
  });
  assert.equal(invalidAdmission.success, false);

  const validRx = createPrescriptionSchema.safeParse({
    patient_id: '11111111-1111-4111-8111-111111111001',
    admission_id: '22222222-2222-4222-8222-222222222001',
    medication_name: 'Amoxicillin',
    dosage: '1 tablet',
    frequency: 'Twice daily',
    prescribed_by: 'Dr. Menon',
  });
  assert.equal(validRx.success, true);

  const shortSummary = upsertDischargeSummarySchema.safeParse({
    patient_id: '11111111-1111-4111-8111-111111111001',
    admission_id: '22222222-2222-4222-8222-222222222001',
    summary_text: 'Too short',
    prepared_by: 'Dr. Menon',
  });
  assert.equal(shortSummary.success, false);
});

test('Express app responds on /api/health and rejects invalid routes cleanly', async () => {
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as { port: number };

  try {
    const healthRes = await fetch(`http://127.0.0.1:${address.port}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { status: string; service: string };
    assert.equal(healthJson.status, 'ok');
    assert.equal(healthJson.service, 'mock-hms-server');

    const missingRes = await fetch(`http://127.0.0.1:${address.port}/api/does-not-exist`);
    assert.equal(missingRes.status, 404);
  } finally {
    server.close();
  }
});
