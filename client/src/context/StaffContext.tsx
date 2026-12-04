import { createContext, useContext, useState, type ReactNode } from 'react';

export interface StaffProfile {
  id: string;
  name: string;
  role: string;
  department: string;
  initials: string;
}

export const STAFF_PROFILES: StaffProfile[] = [
  {
    id: 'staff-1',
    name: 'Dr. Priya Menon',
    role: 'Attending Surgeon',
    department: 'General Surgery',
    initials: 'PM',
  },
  {
    id: 'staff-2',
    name: 'Dr. Siddharth Rao',
    role: 'Consultant Cardiologist',
    department: 'Cardiology',
    initials: 'SR',
  },
  {
    id: 'staff-3',
    name: 'Meenakshi Iyer',
    role: 'Discharge Coordinator',
    department: 'Care Transitions',
    initials: 'MI',
  },
  {
    id: 'staff-4',
    name: 'Dr. Karthik Verma',
    role: 'Senior Resident',
    department: 'Orthopedics',
    initials: 'KV',
  },
];

interface StaffContextValue {
  staff: StaffProfile;
  setStaffById: (id: string) => void;
}

const StaffContext = createContext<StaffContextValue>({
  staff: STAFF_PROFILES[0],
  setStaffById: () => {},
});

const STORAGE_KEY = 'hms_active_staff_id';

export function StaffProvider({ children }: { children: ReactNode }) {
  const [staffId, setStaffId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || STAFF_PROFILES[0].id;
    } catch {
      return STAFF_PROFILES[0].id;
    }
  });

  const staff = STAFF_PROFILES.find((s) => s.id === staffId) || STAFF_PROFILES[0];

  function setStaffById(id: string) {
    setStaffId(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <StaffContext.Provider value={{ staff, setStaffById }}>{children}</StaffContext.Provider>
  );
}

export function useStaff() {
  return useContext(StaffContext);
}
