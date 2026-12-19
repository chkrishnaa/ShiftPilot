import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Store,
  Workflow,
  Boxes,
  CalendarDays,
  ShieldAlert,
  ClipboardCheck,
  ScrollText,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useState } from "react";
import Logo from "./Logo";
import CopilotPanel from "./CopilotPanel";
import { useAuth } from "../context/AuthContext";

const links = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/employees", label: "Employees", icon: Users },
  { to: "/brands", label: "Brands", icon: Store },
  { to: "/processes", label: "Processes", icon: Workflow },
  { to: "/pods", label: "Pods", icon: Boxes },
  { to: "/availability", label: "Availability", icon: CalendarDays },
  { to: "/roster", label: "Roster", icon: CalendarDays },
  { to: "/conflicts", label: "Conflicts", icon: ShieldAlert },
  { to: "/approvals", label: "Approvals", icon: ClipboardCheck },
  { to: "/audit", label: "Audit log", icon: ScrollText, managerOnly: true },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={`min-h-screen bg-mist lg:grid ${collapsed ? "lg:grid-cols-1" : "lg:grid-cols-[240px_1fr]"}`}>
      <aside className={`fixed inset-y-0 left-0 z-30 flex h-screen w-60 flex-col overflow-y-auto bg-ink px-4 py-5 text-white transition lg:sticky lg:top-0 lg:self-start lg:translate-x-0 ${collapsed ? "lg:hidden" : ""} ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-start justify-between gap-2">
          <Logo />
          <button
            type="button"
            className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white"
            onClick={() => {
              setCollapsed(true);
              setOpen(false);
            }}
            aria-label="Close navigation"
          >
            <PanelLeftClose size={18} />
          </button>
        </div>
        <nav className="mt-8 space-y-1">
          {links
            .filter((link) => !link.managerOnly || user?.role === "OPS_MANAGER")
            .map((link) => {
              const Icon = link.icon;
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === "/"}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-md px-3 py-2 text-sm ${isActive ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"}`
                  }
                >
                  <Icon size={16} />
                  {link.label}
                </NavLink>
              );
            })}
        </nav>
        <button
          className="mt-auto flex items-center gap-2 px-3 py-2 pt-8 text-sm text-slate-300 hover:text-white"
          onClick={() => {
            logout();
            navigate("/login");
          }}
        >
          <LogOut size={16} />
          Sign out
        </button>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between border-b border-line bg-white px-4 py-3 lg:px-8">
          <button
            className={`rounded-md p-1 text-ink hover:bg-slate-100 ${collapsed ? "" : "lg:hidden"}`}
            onClick={() => {
              if (collapsed) setCollapsed(false);
              else setOpen((value) => !value);
            }}
            aria-label={collapsed ? "Open navigation" : "Toggle navigation"}
          >
            {collapsed ? <PanelLeftOpen size={20} /> : <Menu size={20} />}
          </button>
          <div>
            <div className="text-sm font-semibold text-ink">Workforce Scheduling & Operations Intelligence</div>
            <div className="text-xs text-slate-500">{user?.name} · {user?.role === "OPS_MANAGER" ? "Operations Manager" : "Pod Lead"}</div>
          </div>
        </header>
        <main className="min-w-0 overflow-x-hidden px-4 py-6 lg:px-8">
          <Outlet />
        </main>
      </div>
      <CopilotPanel />
    </div>
  );
}
