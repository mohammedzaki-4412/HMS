import { ArrowUpDown, Eye, FileCheck2, Pencil, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Patient } from '../../types/hms';
import { AdmissionStatusBadge } from '../layout/StatusBadge';

export type PatientSortField = 'patient_code' | 'full_name' | 'admission_date';

interface PatientTableProps {
  patients: Patient[];
  sortBy: PatientSortField;
  sortDir: 'asc' | 'desc';
  onSort: (field: PatientSortField) => void;
  onEdit: (patient: Patient) => void;
  onAdmit: (patient: Patient) => void;
}

export function PatientTable({
  patients,
  sortBy,
  sortDir,
  onSort,
  onEdit,
  onAdmit,
}: PatientTableProps) {
  function SortHeader({ field, label }: { field: PatientSortField; label: string }) {
    const active = sortBy === field;
    return (
      <button
        type="button"
        onClick={() => onSort(field)}
        className="inline-flex items-center gap-1 text-left font-semibold uppercase tracking-wide text-slate-500 hover:text-slate-900"
      >
        <span>{label}</span>
        <ArrowUpDown
          className={`h-3 w-3 ${active ? 'text-[#0F2942]' : 'text-slate-400'} ${
            active && sortDir === 'desc' ? 'rotate-180' : ''
          }`}
        />
      </button>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">
                <SortHeader field="patient_code" label="Patient ID" />
              </th>
              <th className="px-4 py-3">
                <SortHeader field="full_name" label="Patient Name" />
              </th>
              <th className="px-4 py-3">Age / Gender</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Admission Status</th>
              <th className="px-4 py-3">Assigned Doctor</th>
              <th className="px-4 py-3">
                <SortHeader field="admission_date" label="Admission Date" />
              </th>
              <th className="px-4 py-3 text-right">Quick Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {patients.map((patient) => {
              const latest = patient.latest_admission;
              const hasActiveAdmission =
                latest &&
                ['admitted', 'under_observation', 'ready_for_discharge'].includes(latest.status);

              return (
                <tr key={patient.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-4 py-3 font-mono font-semibold text-[#0F2942]">
                    {patient.patient_code}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/patients/${patient.id}`}
                      className="font-semibold text-slate-900 hover:text-[#1D4ED8]"
                    >
                      {patient.full_name}
                    </Link>
                    {patient.allergies && patient.allergies.toLowerCase() !== 'none' && (
                      <p className="mt-0.5 text-[11px] text-rose-700">
                        Allergy: {patient.allergies}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    <div>
                      {patient.age ?? '—'} yrs · {patient.gender}
                    </div>
                    <div className="text-[11px] text-slate-400">Blood: {patient.blood_group}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {latest ? (
                      <div>
                        <div className="font-medium text-slate-800">{latest.department}</div>
                        <div className="text-[11px] text-slate-500">{latest.encounter_code}</div>
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {latest ? (
                      <AdmissionStatusBadge status={latest.status} />
                    ) : (
                      <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                        Outpatient / Registered
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {latest?.attending_doctor || <span className="text-slate-400">—</span>}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">
                    {latest ? new Date(latest.admission_date).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {!hasActiveAdmission && (
                        <button
                          type="button"
                          onClick={() => onAdmit(patient)}
                          className="inline-flex items-center gap-1 rounded border border-teal-700/25 bg-teal-50 px-2 py-1 text-[11px] font-medium text-teal-800 hover:bg-teal-100"
                        >
                          <UserPlus className="h-3 w-3" />
                          Admit
                        </button>
                      )}
                      {latest?.status === 'ready_for_discharge' && (
                        <Link
                          to={`/discharges?encounter=${latest.id}`}
                          className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
                        >
                          <FileCheck2 className="h-3 w-3" />
                          Discharge
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => onEdit(patient)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                        title="Edit demographics"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <Link
                        to={`/patients/${patient.id}`}
                        className="inline-flex items-center gap-1 rounded bg-[#0F2942] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#173758]"
                      >
                        <Eye className="h-3 w-3" />
                        Profile
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
