import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell, ProtectedRoute } from './components/layout/AppShell';

import LandingPage from './pages/public/LandingPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import OrgDirectoryPage from './pages/public/OrgDirectoryPage';
import LiveBoardPage from './pages/public/LiveBoardPage';

import CustomerDashboard from './pages/customer/CustomerDashboard';
import BookAppointmentPage from './pages/customer/BookAppointmentPage';
import MyAppointmentsPage from './pages/customer/MyAppointmentsPage';
import QueueTrackerPage from './pages/customer/QueueTrackerPage';

import StaffConsolePage from './pages/staff/StaffConsolePage';
import StaffSchedulePage from './pages/staff/StaffSchedulePage';

import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminServicesCountersPage from './pages/admin/AdminServicesCountersPage';
import AdminStaffPage from './pages/admin/AdminStaffPage';
import AdminOrgSettingsPage from './pages/admin/AdminOrgSettingsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/organizations" element={<OrgDirectoryPage />} />
        <Route path="/board/:orgSlug" element={<LiveBoardPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route element={<ProtectedRoute roles={['customer']} />}>
          <Route path="/customer" element={<CustomerDashboard />} />
          <Route path="/customer/book" element={<BookAppointmentPage />} />
          <Route path="/customer/appointments" element={<MyAppointmentsPage />} />
          <Route path="/customer/queue" element={<QueueTrackerPage />} />
        </Route>

        <Route element={<ProtectedRoute roles={['staff', 'admin']} />}>
          <Route path="/staff" element={<StaffConsolePage />} />
          <Route path="/staff/schedule" element={<StaffSchedulePage />} />
        </Route>

        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/services" element={<AdminServicesCountersPage />} />
          <Route path="/admin/staff" element={<AdminStaffPage />} />
          <Route path="/admin/organization" element={<AdminOrgSettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
