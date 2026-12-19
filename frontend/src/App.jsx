import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import AppShell from "./components/AppShell";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import EmployeesPage from "./pages/EmployeesPage";
import BrandsPage from "./pages/BrandsPage";
import ProcessesPage from "./pages/ProcessesPage";
import PodsPage from "./pages/PodsPage";
import AvailabilityPage from "./pages/AvailabilityPage";
import RosterPage from "./pages/RosterPage";
import ConflictsPage from "./pages/ConflictsPage";
import ApprovalsPage from "./pages/ApprovalsPage";
import AuditPage from "./pages/AuditPage";
import { LoadingState } from "./components/ui";

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState label="Checking session" />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <Protected>
            <AppShell />
          </Protected>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="employees" element={<EmployeesPage />} />
        <Route path="brands" element={<BrandsPage />} />
        <Route path="processes" element={<ProcessesPage />} />
        <Route path="pods" element={<PodsPage />} />
        <Route path="availability" element={<AvailabilityPage />} />
        <Route path="roster" element={<RosterPage />} />
        <Route path="conflicts" element={<ConflictsPage />} />
        <Route path="approvals" element={<ApprovalsPage />} />
        <Route path="audit" element={<AuditPage />} />
      </Route>
    </Routes>
  );
}
