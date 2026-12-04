import { Plus, Search, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AdmitPatientModal } from '../components/admissions/AdmitPatientModal';
import { AlertBanner } from '../components/common/AlertBanner';
import { EmptyState } from '../components/common/EmptyState';
import { PatientFormModal } from '../components/patients/PatientFormModal';
import { PatientTable, type PatientSortField } from '../components/patients/PatientTable';
import { Button } from '../components/ui/Button';
import { TableSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { fetchPatients } from '../services/patientsApi';
import type { Patient } from '../types/hms';

export function PatientsPage() {
  const { showToast } = useToast();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [sortBy, setSortBy] = useState<PatientSortField>('patient_code');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [admitPatient, setAdmitPatient] = useState<Patient | null>(null);

  async function load(q = search, st = statusFilter) {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchPatients({ search: q, status: st });
      setPatients(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load patients.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load('', 'all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const departments = useMemo(() => {
    const set = new Set<string>();
    patients.forEach((p) => {
      if (p.latest_admission?.department) set.add(p.latest_admission.department);
    });
    return Array.from(set).sort();
  }, [patients]);

  const displayedPatients = useMemo(() => {
    let list = [...patients];
    if (departmentFilter !== 'all') {
      list = list.filter((p) => p.latest_admission?.department === departmentFilter);
    }
    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'patient_code') {
        cmp = a.patient_code.localeCompare(b.patient_code);
      } else if (sortBy === 'full_name') {
        cmp = a.full_name.localeCompare(b.full_name);
      } else {
        const da = a.latest_admission ? Date.parse(a.latest_admission.admission_date) : 0;
        const db = b.latest_admission ? Date.parse(b.latest_admission.admission_date) : 0;
        cmp = da - db;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [patients, departmentFilter, sortBy, sortDir]);

  function handleSort(field: PatientSortField) {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir(field === 'admission_date' ? 'desc' : 'asc');
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    void load(search, statusFilter);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">
            Search registered patients, inspect encounter status, and open longitudinal medical charts.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setEditingPatient(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Register Patient
        </Button>
      </div>

      {/* Search, Filters & Sort Controls */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-wrap items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs"
      >
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by patient name, ID (PAT-001), phone, or email..."
            className="w-full rounded-md border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-xs text-slate-800 focus:border-[#0F2942] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by admission status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            void load(search, e.target.value);
          }}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#0F2942] focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="admitted">Admitted</option>
          <option value="under_observation">Under Observation</option>
          <option value="ready_for_discharge">Ready for Discharge</option>
          <option value="discharged">Discharged</option>
          <option value="not_admitted">Registered Only</option>
        </select>

        <select
          aria-label="Filter by department"
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#0F2942] focus:outline-none"
        >
          <option value="all">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <Button type="submit" variant="outline" size="sm">
          Apply
        </Button>
      </form>

      {error && (
        <AlertBanner variant="error" title="Unable to load patient directory">
          <p>{error}</p>
          <Button variant="danger" size="sm" className="mt-2" onClick={() => void load()}>
            Retry
          </Button>
        </AlertBanner>
      )}

      {loading ? (
        <TableSkeleton rows={6} />
      ) : displayedPatients.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No matching patients found"
          description="Register a new fictional patient or adjust your department/status filters."
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setEditingPatient(null);
                setFormOpen(true);
              }}
            >
              Register Patient
            </Button>
          }
        />
      ) : (
        <PatientTable
          patients={displayedPatients}
          sortBy={sortBy}
          sortDir={sortDir}
          onSort={handleSort}
          onEdit={(p) => {
            setEditingPatient(p);
            setFormOpen(true);
          }}
          onAdmit={(p) => setAdmitPatient(p)}
        />
      )}

      <PatientFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initialPatient={editingPatient}
        onSaved={(saved) => {
          showToast({
            variant: 'success',
            title: editingPatient ? 'Patient demographics updated' : 'Patient registered',
            description: `${saved.full_name} (${saved.patient_code})`,
          });
          void load();
        }}
      />

      <AdmitPatientModal
        open={Boolean(admitPatient)}
        onClose={() => setAdmitPatient(null)}
        patients={admitPatient ? [admitPatient] : patients}
        preselectedPatient={admitPatient}
        onAdmitted={() => {
          showToast({
            variant: 'success',
            title: 'Patient admitted',
            description: 'Encounter record created and assigned to department.',
          });
          void load();
        }}
      />
    </div>
  );
}
