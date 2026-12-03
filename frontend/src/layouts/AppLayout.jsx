import {
  BarChart3,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardList,
  Gauge,
  History,
  Library,
  LogOut,
  Menu,
  PlusCircle,
  X
} from "lucide-react";
import {
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate
} from "react-router-dom";
import { useState } from "react";
import { AccountNotices } from "../components/AccountNotices";
import { FoundryIcon } from "../components/FoundryIcon";
import { useApp } from "../context/AppContext";
const staffNav = [
  { to: "/opportunities", label: "My Opportunities", icon: ClipboardList },
  { to: "/completed", label: "Completed", icon: CheckCircle2 },
  { to: "/submit", label: "Submit Opportunity", icon: PlusCircle }
];
const managementNav = [
  { to: "/dashboard", label: "Management Dashboard", icon: Gauge },
  { to: "/opportunities", label: "All Opportunities", icon: ClipboardList },
  { to: "/pipeline", label: "Project Delivery", icon: BriefcaseBusiness },
  { to: "/history", label: "History", icon: History },
  { to: "/benefits", label: "Benefits Reporting", icon: BarChart3 },
  { to: "/catalogue", label: "Solution Catalogue", icon: Library }
];
const engineerNav = [
  { to: "/dashboard", label: "Delivery Dashboard", icon: Gauge },
  { to: "/pipeline", label: "Project Delivery", icon: BriefcaseBusiness },
  { to: "/history", label: "History", icon: History },
  { to: "/opportunities", label: "Approved Opportunities", icon: ClipboardList },
  { to: "/benefits", label: "Benefits Reporting", icon: BarChart3 }
];
function pageTitle(pathname, role) {
  const [section, id] = pathname.split("/").filter(Boolean);
  if (section === "dashboard") {
    if (role === "Digital Project Manager") return "Management Dashboard";
    if (role === "AI Foundry Engineer") return "Delivery Dashboard";
    return "Dashboard";
  }
  if (section === "submit") return "Submit an Opportunity";
  if (section === "completed") return "Completed";
  if (section === "opportunities") {
    if (id) return "Opportunity";
    if (role === "Staff") return "My Opportunities";
    if (role === "AI Foundry Engineer") return "Approved Opportunities";
    return "All Opportunities";
  }
  if (section === "pipeline") return "Project Delivery";
  if (section === "history") return "History";
  if (section === "projects") return "Project Details";
  if (section === "benefits") return "Benefits Reporting";
  if (section === "catalogue") return "Solution Catalogue";
  return "AI Foundry";
}
function Layout() {
  const { isAuthenticated, currentUser, signOut, role } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const isStaff = role === "Staff";
  const isEngineer = role === "AI Foundry Engineer";
  const nav = isStaff ? staffNav : isEngineer ? engineerNav : managementNav;
  const user = currentUser;
  const currentTitle = pageTitle(location.pathname, role);
  if (!isAuthenticated) return <Navigate to="/signin" replace />;
  if (isStaff && !location.pathname.startsWith('/opportunities') && location.pathname !== '/submit' && location.pathname !== '/completed') {
    return <Navigate to="/opportunities" replace />;
  }
  return <div className="app-shell">
      <aside className={`sidebar nav-rail ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand rail-brand">
          <div className="brand-mark rail-mark">
            <FoundryIcon size={22} />
          </div>
          <div className="rail-brand-copy">
            <strong>AI Foundry</strong>
            <span>LSBU</span>
          </div>
          <button className="mobile-close" onClick={() => setMobileOpen(false)}>
            <X size={20} />
          </button>
        </div>
        <nav className="rail-nav">
          {nav.map(({ to, label, icon: Icon }) => <NavLink
    key={to}
    to={to}
    title={label}
    aria-label={label}
    onClick={() => setMobileOpen(false)}
    className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}
  >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>)}
        </nav>
        <div className="sidebar-footer rail-footer">
          <span>Opportunity Tracker</span>
        </div>
      </aside>
      {mobileOpen && <div className="sidebar-scrim" onClick={() => setMobileOpen(false)} />}
      <div className="app-main">
        <header className="topbar context-bar">
          <div className="topbar-title context-path">
            <button className="menu-button" onClick={() => setMobileOpen(true)}>
              <Menu size={21} />
            </button>
            <span>
              AI Foundry /{" "}
              {isStaff ? "Staff" : isEngineer ? "Delivery" : "Portfolio"}
            </span>
            <strong>{currentTitle}</strong>
          </div>
          <div className="header-tools">
            <AccountNotices />
            <div className="user-info">
              <div className="avatar">{user.initials}</div>
              <div>
                <strong>{user.name}</strong>
                <span>{role}</span>
              </div>
            </div>
            <button
    className="sign-out-button"
    disabled={signingOut}
    onClick={async () => {
      setSignOutError('');
      setSigningOut(true);
      try { await signOut(); navigate('/signin'); }
      catch (error) { setSignOutError(error.message); }
      finally { setSigningOut(false); }
    }}
    aria-label="Sign out"
  >
              <LogOut size={16} />
              <span>Sign out</span>
            </button>
          </div>
        </header>
        <main className="page-container">
          {signOutError && <p role="alert" className="error-text">{signOutError}</p>}
          <Outlet />
        </main>
      </div>
    </div>;
}
export { Layout as AppLayout };
