import { Routes, Route, Navigate } from 'react-router-dom';
import StaffPortal from './pages/StaffPortal';
import AdminDashboard from './pages/AdminDashboard';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/staff" replace />} />
      <Route path="/staff" element={<StaffPortal />} />
      <Route path="/admin" element={<AdminDashboard />} />
    </Routes>
  );
}
