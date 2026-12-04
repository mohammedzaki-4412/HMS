import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ToastProvider } from './components/ui/Toast';
import { StaffProvider } from './context/StaffContext';
import { AdmissionsPage } from './pages/AdmissionsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DischargesPage } from './pages/DischargesPage';
import { MedicalRecordsPage } from './pages/MedicalRecordsPage';
import { PatientProfilePage } from './pages/PatientProfilePage';
import { PatientsPage } from './pages/PatientsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransfersPage } from './pages/TransfersPage';

export function App() {
  return (
    <StaffProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppShell>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/patients" element={<PatientsPage />} />
              <Route path="/patients/:patientId" element={<PatientProfilePage />} />
              <Route path="/admissions" element={<AdmissionsPage />} />
              <Route path="/records" element={<MedicalRecordsPage />} />
              <Route path="/discharges" element={<DischargesPage />} />
              <Route path="/transfers" element={<TransfersPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppShell>
        </BrowserRouter>
      </ToastProvider>
    </StaffProvider>
  );
}

export default App;
