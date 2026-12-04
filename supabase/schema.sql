-- Mock Hospital Management System (HMS) Database Schema for Supabase PostgreSQL
-- All tables are prefixed with `hms_` so this schema can safely coexist in any Supabase project.

create extension if not exists pgcrypto;

-- 1. Patients
create table if not exists public.hms_patients (
  id uuid primary key default gen_random_uuid(),
  patient_code text not null unique,
  full_name text not null,
  date_of_birth date,
  age integer check (age >= 0 and age <= 130),
  gender text not null check (gender in ('Male', 'Female', 'Other', 'Prefer not to say')),
  email text,
  phone text,
  address text,
  blood_group text not null default 'Unknown' check (
    blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown')
  ),
  emergency_contact_name text,
  emergency_contact_phone text,
  allergies text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_hms_patients_code on public.hms_patients (patient_code);
create index if not exists idx_hms_patients_name on public.hms_patients (full_name);

-- 2. Admissions / Encounters
create table if not exists public.hms_admissions (
  id uuid primary key default gen_random_uuid(),
  encounter_code text not null unique,
  patient_id uuid not null references public.hms_patients(id) on delete cascade,
  admission_date timestamptz not null default now(),
  discharge_date timestamptz,
  department text not null,
  attending_doctor text not null,
  ward_bed text,
  chief_complaint text,
  status text not null default 'admitted' check (
    status in ('admitted', 'under_observation', 'ready_for_discharge', 'discharged', 'cancelled')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_hms_admissions_patient on public.hms_admissions (patient_id);
create index if not exists idx_hms_admissions_status on public.hms_admissions (status);
create index if not exists idx_hms_admissions_date on public.hms_admissions (admission_date desc);

-- 3. Diagnoses
create table if not exists public.hms_diagnoses (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.hms_patients(id) on delete cascade,
  admission_id uuid not null references public.hms_admissions(id) on delete cascade,
  diagnosis_name text not null,
  icd_code text,
  diagnosis_type text not null default 'primary' check (
    diagnosis_type in ('primary', 'secondary', 'provisional')
  ),
  clinical_notes text,
  diagnosed_by text not null,
  diagnosed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_hms_diagnoses_admission on public.hms_diagnoses (admission_id);

-- 4. Prescriptions & Medications
create table if not exists public.hms_prescriptions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.hms_patients(id) on delete cascade,
  admission_id uuid not null references public.hms_admissions(id) on delete cascade,
  medication_name text not null,
  strength text,
  dosage text not null,
  frequency text not null,
  duration text,
  instructions text,
  prescribed_by text not null,
  status text not null default 'active' check (status in ('active', 'completed', 'discontinued')),
  created_at timestamptz not null default now()
);

create index if not exists idx_hms_prescriptions_admission on public.hms_prescriptions (admission_id);

-- 5. Lab Reports & Results
create table if not exists public.hms_lab_reports (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.hms_patients(id) on delete cascade,
  admission_id uuid not null references public.hms_admissions(id) on delete cascade,
  test_name text not null,
  result_value text,
  unit text,
  reference_range text,
  status text not null default 'normal' check (
    status in ('normal', 'abnormal', 'critical', 'pending')
  ),
  recorded_at timestamptz not null default now(),
  notes text,
  attachment_name text,
  created_at timestamptz not null default now()
);

create index if not exists idx_hms_lab_reports_admission on public.hms_lab_reports (admission_id);

-- 6. Doctor / Clinical Notes
create table if not exists public.hms_clinical_notes (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.hms_patients(id) on delete cascade,
  admission_id uuid not null references hms_admissions(id) on delete cascade,
  note_type text not null default 'progress' check (
    note_type in ('progress', 'admission', 'consultation', 'nursing', 'discharge_prep')
  ),
  author_name text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_hms_clinical_notes_admission on public.hms_clinical_notes (admission_id);

-- 7. Discharge Summaries & Consent
create table if not exists public.hms_discharge_summaries (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.hms_patients(id) on delete cascade,
  admission_id uuid not null unique references public.hms_admissions(id) on delete cascade,
  summary_text text not null,
  hospital_course text,
  condition_at_discharge text,
  diet_instructions text,
  activity_instructions text,
  warning_signs text,
  document_url text,
  follow_up_date date,
  consent_status text not null default 'pending' check (
    consent_status in ('granted', 'pending', 'denied', 'revoked')
  ),
  consent_recorded_at timestamptz,
  consent_recorded_by text,
  prepared_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. DischargeBridge Integration Transfer Log (with DB-level duplicate prevention)
create table if not exists public.hms_discharge_transfers (
  id uuid primary key default gen_random_uuid(),
  admission_id uuid not null references public.hms_admissions(id) on delete cascade,
  patient_id uuid not null references public.hms_patients(id) on delete cascade,
  event_id text not null unique,
  hospital_id text not null,
  target_endpoint text not null,
  status text not null check (status in ('pending', 'succeeded', 'failed')),
  payload_hash text not null,
  payload_snapshot jsonb not null,
  http_status integer,
  response_payload jsonb,
  recovery_case_id text,
  recovery_case_code text,
  error_code text,
  error_message text,
  attempted_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_hms_transfers_admission on public.hms_discharge_transfers (admission_id);
create unique index if not exists idx_hms_transfers_single_active_or_succeeded
  on public.hms_discharge_transfers (admission_id)
  where status in ('pending', 'succeeded');

-- 9. Recent Hospital Activity Feed
create table if not exists public.hms_activity_logs (
  id uuid primary key default gen_random_uuid(),
  action_type text not null,
  entity_type text not null,
  entity_id text,
  patient_id uuid references public.hms_patients(id) on delete set null,
  admission_id uuid references public.hms_admissions(id) on delete set null,
  actor_name text not null default 'Hospital Staff',
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_hms_activity_created on public.hms_activity_logs (created_at desc);

-- 10. Explicit Privileges & Row Level Security
-- Server-side Express backend connects with SUPABASE_SERVICE_ROLE_KEY (`service_role`),
-- which bypasses RLS, while blocking direct `anon` / `authenticated` browser access.
grant usage on schema public to service_role;

grant all privileges on table
  public.hms_patients,
  public.hms_admissions,
  public.hms_diagnoses,
  public.hms_prescriptions,
  public.hms_lab_reports,
  public.hms_clinical_notes,
  public.hms_discharge_summaries,
  public.hms_discharge_transfers,
  public.hms_activity_logs
  to service_role;

grant all privileges on all sequences in schema public to service_role;

alter table public.hms_patients enable row level security;
alter table public.hms_admissions enable row level security;
alter table public.hms_diagnoses enable row level security;
alter table public.hms_prescriptions enable row level security;
alter table public.hms_lab_reports enable row level security;
alter table public.hms_clinical_notes enable row level security;
alter table public.hms_discharge_summaries enable row level security;
alter table public.hms_discharge_transfers enable row level security;
alter table public.hms_activity_logs enable row level security;

