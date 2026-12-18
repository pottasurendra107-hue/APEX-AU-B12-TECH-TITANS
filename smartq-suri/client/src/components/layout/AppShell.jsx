import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { Activity, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          <Activity size={22} />
          <span>SmartQ Hospital</span>
        </Link>

        <nav className="nav-links">
          <NavLink to="/organizations" className="nav-link">
            Hospitals
          </NavLink>

          {user?.role === 'customer' && (
            <>
              <NavLink to="/customer" end className="nav-link">
                Patient Portal
              </NavLink>
              <NavLink to="/customer/book" className="nav-link">
                Book OPD
              </NavLink>
              <NavLink to="/customer/appointments" className="nav-link">
                My Visits
              </NavLink>
              <NavLink to="/customer/queue" className="nav-link">
                Live Token
              </NavLink>
            </>
          )}

          {(user?.role === 'staff' || user?.role === 'admin') && (
            <>
              <NavLink to="/staff" end className="nav-link">
                Doctor / Triage Console
              </NavLink>
              <NavLink to="/staff/schedule" className="nav-link">
                OPD Schedule
              </NavLink>
            </>
          )}

          {user?.role === 'admin' && (
            <>
              <NavLink to="/admin" end className="nav-link">
                Analytics
              </NavLink>
              <NavLink to="/admin/services" className="nav-link">
                Depts & Rooms
              </NavLink>
              <NavLink to="/admin/staff" className="nav-link">
                Doctors & Staff
              </NavLink>
              <NavLink to="/admin/organization" className="nav-link">
                Hospital Settings
              </NavLink>
            </>
          )}

          {!user ? (
            <>
              <NavLink to="/login" className="nav-link">
                Sign In
              </NavLink>
              <Link to="/register" className="btn btn-primary btn-sm">
                Patient Sign Up
              </Link>
            </>
          ) : (
            <button type="button" onClick={handleLogout} className="btn btn-secondary btn-sm">
              <LogOut size={15} />
              <span>{user.name.split(' ')[0]}</span>
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}

export function AppShell() {
  return (
    <>
      <Navbar />
      <main className="container page">
        <Outlet />
      </main>
    </>
  );
}

export function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="container page">
        <p>Loading session...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    const home =
      user.role === 'admin' ? '/admin' : user.role === 'staff' ? '/staff' : '/customer';
    return <Navigate to={home} replace />;
  }

  return <Outlet />;
}
