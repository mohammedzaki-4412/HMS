import { getSupabaseAdmin } from '../config/supabase.js';

async function runSeed() {
  const supabase = getSupabaseAdmin();
  const now = Date.now();
  const daysAgo = (d: number) => new Date(now - d * 86400_000).toISOString();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();
  const daysFromNowDate = (d: number) => new Date(now + d * 86400_000).toISOString().slice(0, 10);

  const patients = [
    {
      id: '11111111-1111-4111-8111-111111111001',
      patient_code: 'PAT-001',
      full_name: 'Ravi Kumar',
      date_of_birth: '1964-05-14',
      age: 62,
      gender: 'Male',
      email: 'ravi.kumar@example.test',
      phone: '9000000101',
      address: '42 MG Road, Indiranagar, Bengaluru',
      blood_group: 'O+',
      emergency_contact_name: 'Sunita Kumar (Spouse)',
      emergency_contact_phone: '9000000102',
      allergies: 'Penicillin (mild rash)',
    },
    {
      id: '11111111-1111-4111-8111-111111111002',
      patient_code: 'PAT-002',
      full_name: 'Meera Nair',
      date_of_birth: '1972-11-08',
      age: 54,
      gender: 'Female',
      email: 'meera.nair@example.test',
      phone: '9000000201',
      address: '18 Marine Drive, Kochi',
      blood_group: 'A+',
      emergency_contact_name: 'Arjun Nair (Son)',
      emergency_contact_phone: '9000000202',
      allergies: 'No known drug allergies',
    },
    {
      id: '11111111-1111-4111-8111-111111111003',
      patient_code: 'PAT-003',
      full_name: 'Suresh Patel',
      date_of_birth: '1958-02-21',
      age: 68,
      gender: 'Male',
      email: 'suresh.patel@example.test',
      phone: '9000000301',
      address: '7 Satellite Park, Ahmedabad',
      blood_group: 'B+',
      emergency_contact_name: 'Kavita Patel (Daughter)',
      emergency_contact_phone: '9000000302',
      allergies: 'Sulfa drugs',
    },
    {
      id: '11111111-1111-4111-8111-111111111004',
      patient_code: 'PAT-004',
      full_name: 'Ananya Sharma',
      date_of_birth: '1991-08-19',
      age: 35,
      gender: 'Female',
      email: 'ananya.sharma@example.test',
      phone: '9000000401',
      address: '104 Civil Lines, Jaipur',
      blood_group: 'AB+',
      emergency_contact_name: 'Vikram Sharma (Spouse)',
      emergency_contact_phone: '9000000402',
      allergies: 'None',
    },
    {
      id: '11111111-1111-4111-8111-111111111005',
      patient_code: 'PAT-005',
      full_name: 'David Dsouza',
      date_of_birth: '1979-03-30',
      age: 47,
      gender: 'Male',
      email: 'david.dsouza@example.test',
      phone: '9000000501',
      address: '29 Bandra West, Mumbai',
      blood_group: 'O-',
      emergency_contact_name: 'Maria Dsouza (Spouse)',
      emergency_contact_phone: '9000000502',
      allergies: 'Aspirin sensitivity',
    },
  ];

  const { error: pErr } = await supabase
    .from('hms_patients')
    .upsert(patients, { onConflict: 'patient_code', ignoreDuplicates: true });
  if (pErr) throw pErr;

  const admissions = [
    {
      id: '22222222-2222-4222-8222-222222222001',
      encounter_code: 'ENC-001',
      patient_id: '11111111-1111-4111-8111-111111111001',
      admission_date: daysAgo(4),
      discharge_date: null,
      department: 'General Surgery',
      attending_doctor: 'Dr. Priya Menon',
      ward_bed: 'Surgical Ward B · Bed 12',
      chief_complaint: 'Post-operative laparoscopic cholecystectomy recovery',
      status: 'ready_for_discharge',
    },
    {
      id: '22222222-2222-4222-8222-222222222002',
      encounter_code: 'ENC-002',
      patient_id: '11111111-1111-4111-8111-111111111002',
      admission_date: hoursAgo(2),
      discharge_date: null,
      department: 'Cardiology',
      attending_doctor: 'Dr. Siddharth Rao',
      ward_bed: 'Cardiac Telemetry · Bed 04',
      chief_complaint: 'Uncontrolled hypertension and mild exertional dyspnea',
      status: 'admitted',
    },
    {
      id: '22222222-2222-4222-8222-222222222003',
      encounter_code: 'ENC-003',
      patient_id: '11111111-1111-4111-8111-111111111003',
      admission_date: daysAgo(6),
      discharge_date: daysAgo(1),
      department: 'Pulmonology',
      attending_doctor: 'Dr. Neha Kulkarni',
      ward_bed: 'Medical Ward A · Bed 07',
      chief_complaint: 'Community-acquired pneumonia, resolved',
      status: 'discharged',
    },
    {
      id: '22222222-2222-4222-8222-222222222004',
      encounter_code: 'ENC-004',
      patient_id: '11111111-1111-4111-8111-111111111004',
      admission_date: hoursAgo(3),
      discharge_date: null,
      department: 'Orthopedics',
      attending_doctor: 'Dr. Karthik Verma',
      ward_bed: 'Ortho Recovery · Bed 09',
      chief_complaint: 'Right ankle ORIF post-op monitoring',
      status: 'under_observation',
    },
  ];

  const { error: aErr } = await supabase
    .from('hms_admissions')
    .upsert(admissions, { onConflict: 'encounter_code', ignoreDuplicates: true });
  if (aErr) throw aErr;

  const diagnoses = [
    {
      id: '33333333-3333-4333-8333-333333333001',
      patient_id: '11111111-1111-4111-8111-111111111001',
      admission_id: '22222222-2222-4222-8222-222222222001',
      diagnosis_name: 'Post-operative abdominal surgery recovery (Laparoscopic Cholecystectomy)',
      icd_code: 'K80.20',
      diagnosis_type: 'primary',
      clinical_notes: 'Incision sites clean and dry, tolerating soft oral diet without nausea.',
      diagnosed_by: 'Dr. Priya Menon',
    },
    {
      id: '33333333-3333-4333-8333-333333333002',
      patient_id: '11111111-1111-4111-8111-111111111002',
      admission_id: '22222222-2222-4222-8222-222222222002',
      diagnosis_name: 'Hypertensive urgency with mild fluid overload',
      icd_code: 'I16.0',
      diagnosis_type: 'primary',
      clinical_notes: 'Blood pressure stabilizing on IV-to-oral antihypertensive titration.',
      diagnosed_by: 'Dr. Siddharth Rao',
    },
    {
      id: '33333333-3333-4333-8333-333333333003',
      patient_id: '11111111-1111-4111-8111-111111111003',
      admission_id: '22222222-2222-4222-8222-222222222003',
      diagnosis_name: 'Community-acquired bacterial pneumonia',
      icd_code: 'J15.9',
      diagnosis_type: 'primary',
      clinical_notes: 'Afebrile for 48 hours, oxygen saturation 98% on room air.',
      diagnosed_by: 'Dr. Neha Kulkarni',
    },
    {
      id: '33333333-3333-4333-8333-333333333004',
      patient_id: '11111111-1111-4111-8111-111111111004',
      admission_id: '22222222-2222-4222-8222-222222222004',
      diagnosis_name: 'Right bimalleolar ankle fracture, status post ORIF',
      icd_code: 'S82.841A',
      diagnosis_type: 'primary',
      clinical_notes: 'Distal neurovascular status intact; limb elevated in posterior splint.',
      diagnosed_by: 'Dr. Karthik Verma',
    },
  ];
  await supabase.from('hms_diagnoses').upsert(diagnoses, { onConflict: 'id', ignoreDuplicates: true });

  const prescriptions = [
    {
      id: '44444444-4444-4444-8444-444444444001',
      patient_id: '11111111-1111-4111-8111-111111111001',
      admission_id: '22222222-2222-4222-8222-222222222001',
      medication_name: 'Cefuroxime Axetil',
      strength: '500 mg',
      dosage: '1 tablet',
      frequency: 'Twice daily',
      duration: '5 days',
      instructions: 'Take after meals with a full glass of water.',
      prescribed_by: 'Dr. Priya Menon',
      status: 'active',
    },
    {
      id: '44444444-4444-4444-8444-444444444002',
      patient_id: '11111111-1111-4111-8111-111111111001',
      admission_id: '22222222-2222-4222-8222-222222222001',
      medication_name: 'Paracetamol',
      strength: '500 mg',
      dosage: '1 tablet',
      frequency: 'Every 8 hours as needed for pain',
      duration: '5 days',
      instructions: 'Do not exceed 4 tablets in 24 hours.',
      prescribed_by: 'Dr. Priya Menon',
      status: 'active',
    },
    {
      id: '44444444-4444-4444-8444-444444444003',
      patient_id: '11111111-1111-4111-8111-111111111001',
      admission_id: '22222222-2222-4222-8222-222222222001',
      medication_name: 'Pantoprazole',
      strength: '40 mg',
      dosage: '1 tablet',
      frequency: 'Once daily before breakfast',
      duration: '14 days',
      instructions: 'Take 30 minutes prior to first meal.',
      prescribed_by: 'Dr. Priya Menon',
      status: 'active',
    },
    {
      id: '44444444-4444-4444-8444-444444444004',
      patient_id: '11111111-1111-4111-8111-111111111002',
      admission_id: '22222222-2222-4222-8222-222222222002',
      medication_name: 'Amlodipine',
      strength: '5 mg',
      dosage: '1 tablet',
      frequency: 'Once daily',
      duration: '30 days',
      instructions: 'Monitor home blood pressure daily.',
      prescribed_by: 'Dr. Siddharth Rao',
      status: 'active',
    },
    {
      id: '44444444-4444-4444-8444-444444444005',
      patient_id: '11111111-1111-4111-8111-111111111003',
      admission_id: '22222222-2222-4222-8222-222222222003',
      medication_name: 'Azithromycin',
      strength: '500 mg',
      dosage: '1 tablet',
      frequency: 'Once daily',
      duration: '3 days',
      instructions: 'Complete full course even if symptoms resolve.',
      prescribed_by: 'Dr. Neha Kulkarni',
      status: 'completed',
    },
  ];
  await supabase.from('hms_prescriptions').upsert(prescriptions, { onConflict: 'id', ignoreDuplicates: true });

  const labReports = [
    {
      id: '55555555-5555-4555-8555-555555555001',
      patient_id: '11111111-1111-4111-8111-111111111001',
      admission_id: '22222222-2222-4222-8222-222222222001',
      test_name: 'Hemoglobin',
      result_value: '12.8',
      unit: 'g/dL',
      reference_range: '12.0 - 16.0',
      status: 'normal',
      notes: 'Post-operative Day 3 check stable.',
    },
    {
      id: '55555555-5555-4555-8555-555555555002',
      patient_id: '11111111-1111-4111-8111-111111111001',
      admission_id: '22222222-2222-4222-8222-222222222001',
      test_name: 'WBC Count',
      result_value: '8.4',
      unit: '10^3/uL',
      reference_range: '4.5 - 11.0',
      status: 'normal',
      notes: 'No leukocytosis; no active systemic infection signs.',
    },
    {
      id: '55555555-5555-4555-8555-555555555003',
      patient_id: '11111111-1111-4111-8111-111111111001',
      admission_id: '22222222-2222-4222-8222-222222222001',
      test_name: 'Total Bilirubin',
      result_value: '1.0',
      unit: 'mg/dL',
      reference_range: '0.2 - 1.2',
      status: 'normal',
      notes: 'Normalized after gallbladder surgery.',
    },
    {
      id: '55555555-5555-4555-8555-555555555004',
      patient_id: '11111111-1111-4111-8111-111111111002',
      admission_id: '22222222-2222-4222-8222-222222222002',
      test_name: 'Serum Creatinine',
      result_value: '1.4',
      unit: 'mg/dL',
      reference_range: '0.6 - 1.2',
      status: 'abnormal',
      notes: 'Mildly elevated; repeat in 24 hours.',
    },
  ];
  await supabase.from('hms_lab_reports').upsert(labReports, { onConflict: 'id', ignoreDuplicates: true });

  const notes = [
    {
      id: '66666666-6666-4666-8666-666666666001',
      patient_id: '11111111-1111-4111-8111-111111111001',
      admission_id: '22222222-2222-4222-8222-222222222001',
      note_type: 'discharge_prep',
      author_name: 'Dr. Priya Menon',
      content:
        'Patient ambulating comfortably in ward. Tolerating low-fat soft diet. Surgical dressing dry and intact. Cleared for discharge with 7-day surgical clinic follow-up.',
    },
    {
      id: '66666666-6666-4666-8666-666666666002',
      patient_id: '11111111-1111-4111-8111-111111111002',
      admission_id: '22222222-2222-4222-8222-222222222002',
      note_type: 'admission',
      author_name: 'Dr. Siddharth Rao',
      content:
        'Admitted for blood pressure stabilization and telemetry monitoring. Baseline ECG shows sinus rhythm without acute ST changes.',
    },
  ];
  await supabase.from('hms_clinical_notes').upsert(notes, { onConflict: 'id', ignoreDuplicates: true });

  const summaries = [
    {
      id: '77777777-7777-4777-8777-777777777001',
      patient_id: '11111111-1111-4111-8111-111111111001',
      admission_id: '22222222-2222-4222-8222-222222222001',
      summary_text:
        'Patient Ravi Kumar (62M) recovered smoothly following laparoscopic cholecystectomy. Vitals are stable, pain is controlled with oral analgesia, and wound sites are clean and dry. Discharged home with oral medications and surgical outpatient follow-up.',
      hospital_course:
        'Admitted for elective laparoscopic cholecystectomy. Procedure uncomplicated. Post-operative recovery uneventful; ambulated on POD-1 and resumed oral soft diet.',
      condition_at_discharge: 'Stable, afebrile, ambulating independently',
      diet_instructions: 'Low-fat soft diet for 5 days; avoid fried, spicy, or heavy meals.',
      activity_instructions:
        'Gentle walking encouraged; avoid lifting > 5 kg or strenuous abdominal exercise for 3 weeks.',
      warning_signs:
        'Seek urgent emergency care for fever > 38.5 C, worsening abdominal pain, persistent vomiting, jaundice, chest pain, or redness/pus at incision site.',
      follow_up_date: daysFromNowDate(7),
      consent_status: 'granted',
      consent_recorded_at: new Date(now).toISOString(),
      consent_recorded_by: 'Dr. Priya Menon',
      prepared_by: 'Dr. Priya Menon',
    },
    {
      id: '77777777-7777-4777-8777-777777777003',
      patient_id: '11111111-1111-4111-8111-111111111003',
      admission_id: '22222222-2222-4222-8222-222222222003',
      summary_text:
        'Patient Suresh Patel (68M) completed inpatient IV-to-oral antibiotic therapy for community-acquired pneumonia. Afebrile with clear lung recovery.',
      hospital_course: 'Treated with targeted antimicrobial therapy and chest physiotherapy over 5 days.',
      condition_at_discharge: 'Stable on room air',
      diet_instructions: 'High-protein balanced diet with adequate hydration.',
      activity_instructions: 'Gradual return to daily activities; rest as needed.',
      warning_signs: 'Return immediately for recurrent fever, shortness of breath, or chest pain.',
      follow_up_date: daysFromNowDate(10),
      consent_status: 'granted',
      consent_recorded_at: daysAgo(1),
      consent_recorded_by: 'Dr. Neha Kulkarni',
      prepared_by: 'Dr. Neha Kulkarni',
    },
  ];
  await supabase
    .from('hms_discharge_summaries')
    .upsert(summaries, { onConflict: 'admission_id', ignoreDuplicates: true });

  const activities = [
    {
      id: '88888888-8888-4888-8888-888888888001',
      action_type: 'discharge_ready',
      entity_type: 'admission',
      entity_id: '22222222-2222-4222-8222-222222222001',
      patient_id: '11111111-1111-4111-8111-111111111001',
      admission_id: '22222222-2222-4222-8222-222222222001',
      actor_name: 'Dr. Priya Menon',
      summary: 'Marked Ravi Kumar (ENC-001) ready for discharge and prepared discharge summary',
    },
    {
      id: '88888888-8888-4888-8888-888888888002',
      action_type: 'patient_admitted',
      entity_type: 'admission',
      entity_id: '22222222-2222-4222-8222-222222222002',
      patient_id: '11111111-1111-4111-8111-111111111002',
      admission_id: '22222222-2222-4222-8222-222222222002',
      actor_name: 'Dr. Siddharth Rao',
      summary: 'Admitted Meera Nair (ENC-002) to Cardiology · Cardiac Telemetry Bed 04',
    },
    {
      id: '88888888-8888-4888-8888-888888888003',
      action_type: 'patient_admitted',
      entity_type: 'admission',
      entity_id: '22222222-2222-4222-8222-222222222004',
      patient_id: '11111111-1111-4111-8111-111111111004',
      admission_id: '22222222-2222-4222-8222-222222222004',
      actor_name: 'Dr. Karthik Verma',
      summary: 'Admitted Ananya Sharma (ENC-004) to Orthopedics · Ortho Recovery Bed 09',
    },
    {
      id: '88888888-8888-4888-8888-888888888004',
      action_type: 'patient_discharged',
      entity_type: 'admission',
      entity_id: '22222222-2222-4222-8222-222222222003',
      patient_id: '11111111-1111-4111-8111-111111111003',
      admission_id: '22222222-2222-4222-8222-222222222003',
      actor_name: 'Dr. Neha Kulkarni',
      summary: 'Discharged Suresh Patel (ENC-003) from Pulmonology',
    },
  ];
  await supabase.from('hms_activity_logs').upsert(activities, { onConflict: 'id', ignoreDuplicates: true });

  console.log('Demo seed completed successfully (5 patients, 4 encounters, clinical records).');
}

runSeed().catch((err) => {
  const msg = err?.message || String(err);
  console.error('Seed failed:', msg);
  if (err?.code === '42501' || msg.toLowerCase().includes('permission denied')) {
    console.error(
      '\nHint: Re-run the latest supabase/schema.sql in Supabase SQL Editor so `service_role` has GRANT ALL privileges on the `hms_*` tables, and ensure SUPABASE_SERVICE_ROLE_KEY in server/.env is your secret/service_role key.'
    );
  }
  process.exitCode = 1;
});
