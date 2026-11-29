import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { useAuthStore } from '@/store/authStore';
import AccountPage from '@/pages/AccountPage';
import PolicyPage from '@/pages/PolicyPage';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import ProtectedRoute from '@/components/ProtectedRoute';
import { ToastContainer } from '@/components/Toast';

import PatientLayout from '@/layouts/PatientLayout';
import HospitalLayout from '@/layouts/HospitalLayout';
import AmbulanceLayout from '@/layouts/AmbulanceLayout';
import AdminLayout from '@/layouts/AdminLayout';

import LandingPage from '@/pages/LandingPage';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import UnauthorizedPage from '@/pages/UnauthorizedPage';
import NotBuiltYet from '@/pages/NotBuiltYet';

import PatientDashboard from '@/pages/patient/PatientDashboard';
import SOSPage from '@/pages/patient/SOSPage';
import PatientProfile from '@/pages/patient/PatientProfile';
import PatientEmergencies from '@/pages/patient/PatientEmergencies';
import EmergencyDetail from '@/pages/patient/EmergencyDetail';
import HospitalSearch from '@/pages/patient/HospitalSearch';
import DoctorSearch from '@/pages/patient/DoctorSearch';
import PatientAppointments from '@/pages/patient/PatientAppointments';
import BloodBankSearch from '@/pages/patient/BloodBankSearch';
import NotificationsPage from '@/pages/patient/NotificationsPage';

import HospitalDashboard from '@/pages/hospital/HospitalDashboard';
import HospitalReadiness from '@/pages/hospital/HospitalReadiness';
import AmbulanceDashboard from '@/pages/ambulance/AmbulanceDashboard';
import AdminDashboard from '@/pages/admin/AdminDashboard';
import AdminUsers from '@/pages/admin/AdminUsers';

const todo = (title: string) => <NotBuiltYet title={title} />;

export default function App() {
  const userId = useAuthStore(state => state.user?.id);
  // Separate caches per account; cancel and discard the previous account's requests.
  const queryClient = useMemo(() => new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } }), [userId]);
  useEffect(() => () => { queryClient.clear(); }, [queryClient]);
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            {/* Public */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/terms" element={<PolicyPage />} />
            <Route path="/privacy" element={<PolicyPage privacy />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/account" element={<AccountPage />} />
            </Route>
            <Route path="/unauthorized" element={<UnauthorizedPage />} />
            <Route path="/guardian" element={<Navigate to="/patient" replace />} />
            <Route path="/doctor" element={<Navigate to="/account" replace />} />
            <Route path="/hospitals" element={<Navigate to="/patient/hospitals" replace />} />

            {/* Patient portal */}
            <Route element={<ProtectedRoute roles={['PATIENT', 'GUARDIAN']} />}>
              <Route path="/patient" element={<PatientLayout />}>
                <Route index element={<PatientDashboard />} />
                <Route path="sos" element={<SOSPage />} />
                <Route path="profile" element={<PatientProfile />} />
                <Route path="emergencies" element={<PatientEmergencies />} />
                <Route path="emergencies/:id" element={<EmergencyDetail />} />
                <Route path="hospitals" element={<HospitalSearch />} />
                <Route path="doctors" element={<DoctorSearch />} />
                <Route path="appointments" element={<PatientAppointments />} />
                <Route path="blood-banks" element={<BloodBankSearch />} />
                <Route path="notifications" element={<NotificationsPage />} />
              </Route>
            </Route>

            {/* Hospital portal */}
            <Route element={<ProtectedRoute roles={['HOSPITAL']} />}>
              <Route path="/hospital" element={<HospitalLayout />}>
                <Route index element={<HospitalDashboard />} />
                <Route path="readiness" element={<HospitalReadiness />} />
                <Route path="profile" element={todo('Hospital profile')} />
                <Route path="emergencies" element={todo('Hospital emergency history')} />
                <Route path="doctors" element={todo('Hospital doctors')} />
                <Route path="appointments" element={todo('Hospital appointments')} />
                <Route path="blood-bank" element={todo('Hospital blood bank')} />
                <Route path="notifications" element={todo('Hospital notifications')} />
              </Route>
            </Route>

            {/* Ambulance portal */}
            <Route element={<ProtectedRoute roles={['AMBULANCE']} />}>
              <Route path="/ambulance" element={<AmbulanceLayout />}>
                <Route index element={<AmbulanceDashboard />} />
                <Route path="trips" element={todo('Ambulance trips')} />
                <Route path="history" element={todo('Ambulance trip history')} />
                <Route path="profile" element={todo('Ambulance profile')} />
                <Route path="notifications" element={todo('Ambulance notifications')} />
              </Route>
            </Route>

            {/* Admin portal */}
            <Route element={<ProtectedRoute roles={['ADMIN']} />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="hospitals" element={todo('Hospital verification')} />
                <Route path="doctors" element={todo('Doctor verification')} />
                <Route path="ambulances" element={todo('Ambulance provider verification')} />
                <Route path="blood-banks" element={todo('Blood bank verification')} />
                <Route path="emergencies" element={todo('Emergency monitoring')} />
                <Route path="audit-logs" element={todo('Audit logs')} />
                <Route path="complaints" element={todo('Complaints')} />
                <Route path="config" element={todo('System configuration')} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastContainer />
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
