-- Fictional Demo Seed Data for Mock HMS (Hackathon Demonstration Only)
-- Safe to run multiple times (uses ON CONFLICT DO NOTHING).

insert into public.hms_patients (
  id, patient_code, full_name, date_of_birth, age, gender, email, phone, address, blood_group, emergency_contact_name, emergency_contact_phone, allergies
) values
  (
    '11111111-1111-4111-8111-111111111001',
    'PAT-001',
    'Ravi Kumar',
    '1964-05-14',
    62,
    'Male',
    'ravi.kumar@example.test',
    '9000000101',
    '42 MG Road, Indiranagar, Bengaluru',
    'O+',
    'Sunita Kumar (Spouse)',
    '9000000102',
    'Penicillin (mild rash)'
  ),
  (
    '11111111-1111-4111-8111-111111111002',
    'PAT-002',
    'Meera Nair',
    '1972-11-08',
    54,
    'Female',
    'meera.nair@example.test',
    '9000000201',
    '18 Marine Drive, Kochi',
    'A+',
    'Arjun Nair (Son)',
    '9000000202',
    'No known drug allergies'
  ),
  (
    '11111111-1111-4111-8111-111111111003',
    'PAT-003',
    'Suresh Patel',
    '1958-02-21',
    68,
    'Male',
    'suresh.patel@example.test',
    '9000000301',
    '7 Satellite Park, Ahmedabad',
    'B+',
    'Kavita Patel (Daughter)',
    '9000000302',
    'Sulfa drugs'
  ),
  (
    '11111111-1111-4111-8111-111111111004',
    'PAT-004',
    'Ananya Sharma',
    '1991-08-19',
    35,
    'Female',
    'ananya.sharma@example.test',
    '9000000401',
    '104 Civil Lines, Jaipur',
    'AB+',
    'Vikram Sharma (Spouse)',
    '9000000402',
    'None'
  ),
  (
    '11111111-1111-4111-8111-111111111005',
    'PAT-005',
    'David Dsouza',
    '1979-03-30',
    47,
    'Male',
    'david.dsouza@example.test',
    '9000000501',
    '29 Bandra West, Mumbai',
    'O-',
    'Maria Dsouza (Spouse)',
    '9000000502',
    'Aspirin sensitivity'
  )
on conflict (patient_code) do nothing;

insert into public.hms_admissions (
  id, encounter_code, patient_id, admission_date, discharge_date, department, attending_doctor, ward_bed, chief_complaint, status
) values
  (
    '22222222-2222-4222-8222-222222222001',
    'ENC-001',
    '11111111-1111-4111-8111-111111111001',
    now() - interval '4 days',
    null,
    'General Surgery',
    'Dr. Priya Menon',
    'Surgical Ward B · Bed 12',
    'Post-operative laparoscopic cholecystectomy recovery',
    'ready_for_discharge'
  ),
  (
    '22222222-2222-4222-8222-222222222002',
    'ENC-002',
    '11111111-1111-4111-8111-111111111002',
    now() - interval '2 hours',
    null,
    'Cardiology',
    'Dr. Siddharth Rao',
    'Cardiac Telemetry · Bed 04',
    'Uncontrolled hypertension and mild exertional dyspnea',
    'admitted'
  ),
  (
    '22222222-2222-4222-8222-222222222003',
    'ENC-003',
    '11111111-1111-4111-8111-111111111003',
    now() - interval '6 days',
    now() - interval '1 day',
    'Pulmonology',
    'Dr. Neha Kulkarni',
    'Medical Ward A · Bed 07',
    'Community-acquired pneumonia, resolved',
    'discharged'
  ),
  (
    '22222222-2222-4222-8222-222222222004',
    'ENC-004',
    '11111111-1111-4111-8111-111111111004',
    now() - interval '3 hours',
    null,
    'Orthopedics',
    'Dr. Karthik Verma',
    'Ortho Recovery · Bed 09',
    'Right ankle ORIF post-op monitoring',
    'under_observation'
  )
on conflict (encounter_code) do nothing;

insert into public.hms_diagnoses (
  id, patient_id, admission_id, diagnosis_name, icd_code, diagnosis_type, clinical_notes, diagnosed_by
) values
  (
    '33333333-3333-4333-8333-333333333001',
    '11111111-1111-4111-8111-111111111001',
    '22222222-2222-4222-8222-222222222001',
    'Post-operative abdominal surgery recovery (Laparoscopic Cholecystectomy)',
    'K80.20',
    'primary',
    'Incision sites clean and dry, tolerating soft oral diet without nausea.',
    'Dr. Priya Menon'
  ),
  (
    '33333333-3333-4333-8333-333333333002',
    '11111111-1111-4111-8111-111111111002',
    '22222222-2222-4222-8222-222222222002',
    'Hypertensive urgency with mild fluid overload',
    'I16.0',
    'primary',
    'Blood pressure stabilizing on IV-to-oral antihypertensive titration.',
    'Dr. Siddharth Rao'
  ),
  (
    '33333333-3333-4333-8333-333333333003',
    '11111111-1111-4111-8111-111111111003',
    '22222222-2222-4222-8222-222222222003',
    'Community-acquired bacterial pneumonia',
    'J15.9',
    'primary',
    'Afebrile for 48 hours, oxygen saturation 98% on room air.',
    'Dr. Neha Kulkarni'
  ),
  (
    '33333333-3333-4333-8333-333333333004',
    '11111111-1111-4111-8111-111111111004',
    '22222222-2222-4222-8222-222222222004',
    'Right bimalleolar ankle fracture, status post ORIF',
    'S82.841A',
    'primary',
    'Distal neurovascular status intact; limb elevated in posterior splint.',
    'Dr. Karthik Verma'
  )
on conflict (id) do nothing;

insert into public.hms_prescriptions (
  id, patient_id, admission_id, medication_name, strength, dosage, frequency, duration, instructions, prescribed_by, status
) values
  (
    '44444444-4444-4444-8444-444444444001',
    '11111111-1111-4111-8111-111111111001',
    '22222222-2222-4222-8222-222222222001',
    'Cefuroxime Axetil',
    '500 mg',
    '1 tablet',
    'Twice daily',
    '5 days',
    'Take after meals with a full glass of water.',
    'Dr. Priya Menon',
    'active'
  ),
  (
    '44444444-4444-4444-8444-444444444002',
    '11111111-1111-4111-8111-111111111001',
    '22222222-2222-4222-8222-222222222001',
    'Paracetamol',
    '500 mg',
    '1 tablet',
    'Every 8 hours as needed for pain',
    '5 days',
    'Do not exceed 4 tablets in 24 hours.',
    'Dr. Priya Menon',
    'active'
  ),
  (
    '44444444-4444-4444-8444-444444444003',
    '11111111-1111-4111-8111-111111111001',
    '22222222-2222-4222-8222-222222222001',
    'Pantoprazole',
    '40 mg',
    '1 tablet',
    'Once daily before breakfast',
    '14 days',
    'Take 30 minutes prior to first meal.',
    'Dr. Priya Menon',
    'active'
  ),
  (
    '44444444-4444-4444-8444-444444444004',
    '11111111-1111-4111-8111-111111111002',
    '22222222-2222-4222-8222-222222222002',
    'Amlodipine',
    '5 mg',
    '1 tablet',
    'Once daily',
    '30 days',
    'Monitor home blood pressure daily.',
    'Dr. Siddharth Rao',
    'active'
  ),
  (
    '44444444-4444-4444-8444-444444444005',
    '11111111-1111-4111-8111-111111111003',
    '22222222-2222-4222-8222-222222222003',
    'Azithromycin',
    '500 mg',
    '1 tablet',
    'Once daily',
    '3 days',
    'Complete full course even if symptoms resolve.',
    'Dr. Neha Kulkarni',
    'completed'
  )
on conflict (id) do nothing;

insert into public.hms_lab_reports (
  id, patient_id, admission_id, test_name, result_value, unit, reference_range, status, notes
) values
  (
    '55555555-5555-4555-8555-555555555001',
    '11111111-1111-4111-8111-111111111001',
    '22222222-2222-4222-8222-222222222001',
    'Hemoglobin',
    '12.8',
    'g/dL',
    '12.0 - 16.0',
    'normal',
    'Post-operative Day 3 check stable.'
  ),
  (
    '55555555-5555-4555-8555-555555555002',
    '11111111-1111-4111-8111-111111111001',
    '22222222-2222-4222-8222-222222222001',
    'WBC Count',
    '8.4',
    '10^3/uL',
    '4.5 - 11.0',
    'normal',
    'No leukocytosis; no active systemic infection signs.'
  ),
  (
    '55555555-5555-4555-8555-555555555003',
    '11111111-1111-4111-8111-111111111001',
    '22222222-2222-4222-8222-222222222001',
    'Total Bilirubin',
    '1.0',
    'mg/dL',
    '0.2 - 1.2',
    'normal',
    'Normalized after gallbladder surgery.'
  ),
  (
    '55555555-5555-4555-8555-555555555004',
    '11111111-1111-4111-8111-111111111002',
    '22222222-2222-4222-8222-222222222002',
    'Serum Creatinine',
    '1.4',
    'mg/dL',
    '0.6 - 1.2',
    'abnormal',
    'Mildly elevated; repeat in 24 hours.'
  )
on conflict (id) do nothing;

insert into public.hms_clinical_notes (
  id, patient_id, admission_id, note_type, author_name, content
) values
  (
    '66666666-6666-4666-8666-666666666001',
    '11111111-1111-4111-8111-111111111001',
    '22222222-2222-4222-8222-222222222001',
    'discharge_prep',
    'Dr. Priya Menon',
    'Patient ambulating comfortably in ward. Tolerating low-fat soft diet. Surgical dressing dry and intact. Cleared for discharge with 7-day surgical clinic follow-up.'
  ),
  (
    '66666666-6666-4666-8666-666666666002',
    '11111111-1111-4111-8111-111111111002',
    '22222222-2222-4222-8222-222222222002',
    'admission',
    'Dr. Siddharth Rao',
    'Admitted for blood pressure stabilization and telemetry monitoring. Baseline ECG shows sinus rhythm without acute ST changes.'
  )
on conflict (id) do nothing;

insert into public.hms_discharge_summaries (
  id, patient_id, admission_id, summary_text, hospital_course, condition_at_discharge, diet_instructions, activity_instructions, warning_signs, follow_up_date, consent_status, consent_recorded_at, consent_recorded_by, prepared_by
) values
  (
    '77777777-7777-4777-8777-777777777001',
    '11111111-1111-4111-8111-111111111001',
    '22222222-2222-4222-8222-222222222001',
    'Patient Ravi Kumar (62M) recovered smoothly following laparoscopic cholecystectomy. Vitals are stable, pain is controlled with oral analgesia, and wound sites are clean and dry. Discharged home with oral medications and surgical outpatient follow-up.',
    'Admitted for elective laparoscopic cholecystectomy. Procedure uncomplicated. Post-operative recovery uneventful; ambulated on POD-1 and resumed oral soft diet.',
    'Stable, afebrile, ambulating independently',
    'Low-fat soft diet for 5 days; avoid fried, spicy, or heavy meals.',
    'Gentle walking encouraged; avoid lifting > 5 kg or strenuous abdominal exercise for 3 weeks.',
    'Seek urgent emergency care for fever > 38.5 C, worsening abdominal pain, persistent vomiting, jaundice, chest pain, or redness/pus at incision site.',
    (current_date + interval '7 days')::date,
    'granted',
    now(),
    'Dr. Priya Menon',
    'Dr. Priya Menon'
  ),
  (
    '77777777-7777-4777-8777-777777777003',
    '11111111-1111-4111-8111-111111111003',
    '22222222-2222-4222-8222-222222222003',
    'Patient Suresh Patel (68M) completed inpatient IV-to-oral antibiotic therapy for community-acquired pneumonia. Afebrile with clear lung recovery.',
    'Treated with targeted antimicrobial therapy and chest physiotherapy over 5 days.',
    'Stable on room air',
    'High-protein balanced diet with adequate hydration.',
    'Gradual return to daily activities; rest as needed.',
    'Return immediately for recurrent fever, shortness of breath, or chest pain.',
    (current_date + interval '10 days')::date,
    'granted',
    now() - interval '1 day',
    'Dr. Neha Kulkarni',
    'Dr. Neha Kulkarni'
  )
on conflict (admission_id) do nothing;

insert into public.hms_activity_logs (
  id, action_type, entity_type, entity_id, patient_id, admission_id, actor_name, summary
) values
  (
    '88888888-8888-4888-8888-888888888001',
    'discharge_ready',
    'admission',
    '22222222-2222-4222-8222-222222222001',
    '11111111-1111-4111-8111-111111111001',
    '22222222-2222-4222-8222-222222222001',
    'Dr. Priya Menon',
    'Marked Ravi Kumar (ENC-001) ready for discharge and prepared discharge summary'
  ),
  (
    '88888888-8888-4888-8888-888888888002',
    'patient_admitted',
    'admission',
    '22222222-2222-4222-8222-222222222002',
    '11111111-1111-4111-8111-111111111002',
    '22222222-2222-4222-8222-222222222002',
    'Dr. Siddharth Rao',
    'Admitted Meera Nair (ENC-002) to Cardiology · Cardiac Telemetry Bed 04'
  ),
  (
    '88888888-8888-4888-8888-888888888003',
    'patient_admitted',
    'admission',
    '22222222-2222-4222-8222-222222222004',
    '11111111-1111-4111-8111-111111111004',
    '22222222-2222-4222-8222-222222222004',
    'Dr. Karthik Verma',
    'Admitted Ananya Sharma (ENC-004) to Orthopedics · Ortho Recovery Bed 09'
  ),
  (
    '88888888-8888-4888-8888-888888888004',
    'patient_discharged',
    'admission',
    '22222222-2222-4222-8222-222222222003',
    '11111111-1111-4111-8111-111111111003',
    '22222222-2222-4222-8222-222222222003',
    'Dr. Neha Kulkarni',
    'Discharged Suresh Patel (ENC-003) from Pulmonology'
  )
on conflict (id) do nothing;
