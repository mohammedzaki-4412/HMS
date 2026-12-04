import { z } from 'zod';

const optionalTrimmedString = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null));

const optionalEmail = z
  .string()
  .trim()
  .email('Must be a valid email address')
  .optional()
  .nullable()
  .or(z.literal('').transform(() => null))
  .default(null);

const optionalUrl = z
  .string()
  .trim()
  .url('Must be a valid URL')
  .optional()
  .nullable()
  .or(z.literal('').transform(() => null))
  .default(null);

export const createPatientSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(160),
  date_of_birth: optionalTrimmedString,
  age: z.coerce.number().int().min(0).max(130).nullable().optional().default(null),
  gender: z.enum(['Male', 'Female', 'Other', 'Prefer not to say']),
  email: optionalEmail,
  phone: optionalTrimmedString,
  address: optionalTrimmedString,
  blood_group: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'])
    .optional()
    .default('Unknown'),
  emergency_contact_name: optionalTrimmedString,
  emergency_contact_phone: optionalTrimmedString,
  allergies: optionalTrimmedString,
});

export const updatePatientSchema = createPatientSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided for update' }
);

export const createAdmissionSchema = z.object({
  patient_id: z.string().uuid('Valid patient_id is required'),
  admission_date: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid admission_date'),
  department: z.string().trim().min(2, 'Department is required').max(100),
  attending_doctor: z.string().trim().min(2, 'Attending doctor is required').max(120),
  ward_bed: optionalTrimmedString,
  chief_complaint: optionalTrimmedString,
  status: z
    .enum(['admitted', 'under_observation', 'ready_for_discharge'])
    .optional()
    .default('admitted'),
});

export const updateAdmissionStatusSchema = z.object({
  status: z.enum([
    'admitted',
    'under_observation',
    'ready_for_discharge',
    'discharged',
    'cancelled',
  ]),
  ward_bed: optionalTrimmedString,
  attending_doctor: z.string().trim().min(2).max(120).optional(),
  department: z.string().trim().min(2).max(100).optional(),
});

export const createDiagnosisSchema = z.object({
  patient_id: z.string().uuid(),
  admission_id: z.string().uuid(),
  diagnosis_name: z.string().trim().min(2, 'Diagnosis name is required').max(250),
  icd_code: optionalTrimmedString,
  diagnosis_type: z.enum(['primary', 'secondary', 'provisional']).default('primary'),
  clinical_notes: optionalTrimmedString,
  diagnosed_by: z.string().trim().min(2, 'Clinician name is required').max(120),
});

export const createPrescriptionSchema = z.object({
  patient_id: z.string().uuid(),
  admission_id: z.string().uuid(),
  medication_name: z.string().trim().min(1, 'Medication name is required').max(160),
  strength: optionalTrimmedString,
  dosage: z.string().trim().min(1, 'Dosage is required').max(100),
  frequency: z.string().trim().min(1, 'Frequency is required').max(120),
  duration: optionalTrimmedString,
  instructions: optionalTrimmedString,
  prescribed_by: z.string().trim().min(2, 'Prescriber name is required').max(120),
  status: z.enum(['active', 'completed', 'discontinued']).optional().default('active'),
});

export const updatePrescriptionStatusSchema = z.object({
  status: z.enum(['active', 'completed', 'discontinued']),
});

export const createLabReportSchema = z.object({
  patient_id: z.string().uuid(),
  admission_id: z.string().uuid(),
  test_name: z.string().trim().min(1, 'Lab test name is required').max(160),
  result_value: optionalTrimmedString,
  unit: optionalTrimmedString,
  reference_range: optionalTrimmedString,
  status: z.enum(['normal', 'abnormal', 'critical', 'pending']).default('normal'),
  recorded_at: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid recorded_at'),
  notes: optionalTrimmedString,
  attachment_name: optionalTrimmedString,
});

export const createClinicalNoteSchema = z.object({
  patient_id: z.string().uuid(),
  admission_id: z.string().uuid(),
  note_type: z
    .enum(['progress', 'admission', 'consultation', 'nursing', 'discharge_prep'])
    .default('progress'),
  author_name: z.string().trim().min(2, 'Author name is required').max(120),
  content: z.string().trim().min(2, 'Clinical note content is required').max(5000),
});

export const upsertDischargeSummarySchema = z.object({
  patient_id: z.string().uuid(),
  admission_id: z.string().uuid(),
  summary_text: z.string().trim().min(10, 'Discharge summary must be at least 10 characters'),
  hospital_course: optionalTrimmedString,
  condition_at_discharge: optionalTrimmedString,
  diet_instructions: optionalTrimmedString,
  activity_instructions: optionalTrimmedString,
  warning_signs: optionalTrimmedString,
  document_url: optionalUrl,
  follow_up_date: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid follow_up_date')
    .transform((v) => (v && v.length > 0 ? v : null)),
  consent_status: z.enum(['granted', 'pending', 'denied', 'revoked']).default('pending'),
  consent_recorded_by: optionalTrimmedString,
  prepared_by: z.string().trim().min(2, 'Prepared by is required').max(120),
});

export const executeDischargeSchema = z.object({
  discharge_date: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid discharge_date'),
  follow_up_date: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid follow_up_date'),
  consent_status: z.enum(['granted', 'pending', 'denied', 'revoked']).optional(),
  consent_recorded_by: optionalTrimmedString,
  performed_by: z.string().trim().min(2).max(120).optional().default('Hospital Staff'),
});
