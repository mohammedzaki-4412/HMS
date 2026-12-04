# Mock Hospital Management System (HMS) for DischargeBridge Integration

> **Hackathon Demonstration Notice:** This application is a **Mock Hospital Management System** created strictly for hackathon demonstration and integration testing with **DischargeBridge**. It uses synthetic/fictional patient records and is **not** connected to any real hospital or clinical production database.

## Overview

The Mock HMS models a hospital's internal inpatient administration portal:
- **Hospital Dashboard**: Total patients, currently admitted patients, discharged patients, today's admissions, DischargeBridge sync status, and recent hospital activity.
- **Patient Management**: Register patients (auto-generating sequential IDs like `PAT-001`), edit demographics, search/filter patients, and open full patient charts.
- **Admission Management**: Admit patients, generate encounter IDs (`ENC-001`), assign departments, attending clinicians, ward/bed, and update encounter statuses.
- **Medical Records**: Structured management of diagnoses (with ICD-10 codes), prescriptions/medications, lab reports (with file attachment support), doctor notes, and discharge summaries.
- **Discharge Management & DischargeBridge Integration**: Guided discharge workflow with clinical verification, follow-up date selection, patient consent recording, exact payload confirmation screen, server-side webhook dispatch (`POST http://localhost:5000/api/integrations/hospital/discharge`), and database-enforced duplicate transfer prevention.

## Tech Stack

- **Frontend**: React 19 + Vite + TypeScript + Tailwind CSS v4 + Lucide Icons
- **Backend**: Node.js + Express + TypeScript + Zod validation
- **Database**: Supabase PostgreSQL (`hms_*` prefixed tables so it can run safely in its own project or alongside DischargeBridge's Supabase project)

---

## Project Structure

```
HMS/
├── .env.example
├── package.json
├── supabase/
│   ├── schema.sql          # PostgreSQL schema (hms_* tables & duplicate-transfer unique index)
│   └── seed.sql            # Fictional demo data SQL script
├── server/
│   ├── .env.example
│   └── src/
│       ├── config/         # Environment & Supabase admin client
│       ├── routes/         # Express REST endpoints
│       ├── services/       # Business logic & DischargeBridge HTTP client
│       ├── validators/     # Zod input schemas
│       ├── scripts/seed.ts # CLI demo seed runner
│       └── test/hms.test.ts
└── client/
    ├── .env.example
    └── src/
        ├── components/     # Reusable layout, forms, records, and Discharge Wizard
        ├── pages/          # Dashboard, Patients, Patient Profile, Admissions, Discharges
        └── services/       # Frontend API service layer
```

---

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Configure Supabase PostgreSQL

1. Open your Supabase project's **SQL Editor**.
2. Run [`supabase/schema.sql`](./supabase/schema.sql) to create all `hms_*` tables and indexes.
3. (Optional) Run [`supabase/seed.sql`](./supabase/seed.sql) directly in the SQL Editor, **or** use the CLI seed command in Step 4.

### 3. Configure Environment Variables

Create `server/.env` from `server/.env.example`:

```bash
cp server/.env.example server/.env
```

Fill in `server/.env`:
```env
PORT=5001
CLIENT_ORIGIN=http://localhost:5174

HOSPITAL_ID=HOSP-001
HOSPITAL_NAME=Metro General Mock Hospital

SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

DISCHARGEBRIDGE_BASE_URL=http://localhost:5000
DISCHARGEBRIDGE_DISCHARGE_PATH=/api/integrations/hospital/discharge
DISCHARGEBRIDGE_INTEGRATION_SECRET=change-me-local-hospital-secret
DISCHARGEBRIDGE_TIMEOUT_MS=10000
```

> **Important:** `DISCHARGEBRIDGE_INTEGRATION_SECRET` must match `HOSPITAL_INTEGRATION_SECRET` in DischargeBridge's `server/.env` (and is kept strictly server-side; never exposed to the browser).

Create `client/.env` from `client/.env.example`:

```bash
cp client/.env.example client/.env
```

### 4. Seed Demo Data

```bash
npm run seed
```

This idempotently seeds 5 fictional patients (`PAT-001` through `PAT-005`), 4 encounters (`ENC-001` through `ENC-004`), diagnoses, prescriptions, lab reports, clinical notes, and a prepared discharge summary for `Ravi Kumar (PAT-001 / ENC-001)` who is **Ready for Discharge**.

---

## Commands to Run the Application

### Run Both Backend & Frontend Together

```bash
npm run dev
```

### Run Backend & Frontend Separately

From the repository root (`Z:\1\HMS`):

**Backend (Express API on `http://localhost:5001`):**
```bash
npm --prefix server run dev
```

**Frontend (Vite React app on `http://localhost:5174`):**
```bash
npm --prefix client run dev
```

> Or if you are already inside `server/` or `client/`, run `npm run dev` directly without `--prefix`.

### Build & Automated Tests

```bash
npm run build
npm test
```

---

## DischargeBridge End-to-End Integration Testing

1. Start **DischargeBridge** backend on `http://localhost:5000` (with matching `HOSPITAL_INTEGRATION_SECRET` and `HOSPITAL_ID=HOSP-001`).
2. Start **Mock HMS** backend (`http://localhost:5001`) and frontend (`http://localhost:5174`).
3. Open `http://localhost:5174` in your browser.
4. Click **Patients** -> open **Ravi Kumar (`PAT-001`)**, or go directly to **Discharge & Bridge** in the sidebar.
5. Verify his diagnosis, prescriptions, lab reports, discharge summary, follow-up date, and consent status (`granted`).
6. Click **Discharge & Send to DischargeBridge** (or **Review & Discharge**).
7. In the confirmation modal:
   - Check the **Demo Consent Attestation** checkbox.
   - Review the **Exact Data Being Transferred** JSON preview.
   - Check the confirmation checkbox and click **Discharge Patient & Send to DischargeBridge**.
8. Confirm the success banner shows HTTP `201`, the generated `event_id`, and the returned `recovery_case_code`.
9. Verify duplicate transfer protection: reopening the receipt shows the transfer is locked (`Duplicate Transfer Guard Active`), and calling `POST /api/discharges/:admissionId/execute` again returns `409 DUPLICATE_DISCHARGE_TRANSFER`.
10. Verify failure & retry handling: stop DischargeBridge (or use a wrong secret), discharge another patient (e.g. `Meera Nair / ENC-002` after preparing her summary & consent), observe the transfer status shows **Transfer Failed** with the exact error, then restart DischargeBridge and click **Retry DischargeBridge Transfer**.
