import { Link } from 'react-router-dom';
import { CalendarCheck, Clock, ShieldCheck, Stethoscope } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/ui/Primitives';

export default function LandingPage() {
  const { user } = useAuth();

  const dashboardPath =
    user?.role === 'admin' ? '/admin' : user?.role === 'staff' ? '/staff' : '/customer';

  return (
    <div>
      <section
        className="card"
        style={{
          padding: '2.5rem 2rem',
          background: 'linear-gradient(135deg, #eff6ff 0%, #ffffff 65%)',
          marginBottom: '1.5rem',
        }}
      >
        <div style={{ maxWidth: '700px' }}>
          <span className="badge badge-primary" style={{ marginBottom: '0.75rem' }}>
            Hospital Smart Queue & Outpatient Management
          </span>
          <h1 className="page-title" style={{ fontSize: '2.2rem', marginBottom: '0.75rem' }}>
            Seamless OPD check-ins, triage-aware queues, and real-time room boards.
          </h1>
          <p className="page-subtitle" style={{ fontSize: '1.05rem', marginBottom: '1.5rem' }}>
            SmartQ Hospital connects patients, doctors, receptionists, and hospital administrators
            with instant digital tokens, priority triage ordering, conflict-free OPD slot booking,
            and live lobby display boards.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link to="/organizations" className="btn btn-primary">
              Find Hospital & Departments
            </Link>
            <Link to="/board/apex-care-hospital" className="btn btn-secondary">
              Lobby Command Board
            </Link>
            {user ? (
              <Link to={dashboardPath} className="btn btn-secondary">
                Go to Portal
              </Link>
            ) : (
              <Link to="/login" className="btn btn-secondary">
                Sign In
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-4">
        <Card>
          <Clock size={24} color="var(--primary)" />
          <h3 style={{ margin: '0.75rem 0 0.35rem', fontSize: '1rem' }}>Triage-Aware Tokens</h3>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Emergency, priority, appointment, and walk-in patients flow into one unified OPD queue.
          </p>
        </Card>
        <Card>
          <CalendarCheck size={24} color="var(--success)" />
          <h3 style={{ margin: '0.75rem 0 0.35rem', fontSize: '1rem' }}>OPD Slot Booking</h3>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Select department, doctor, and time slot with atomic double-booking protection.
          </p>
        </Card>
        <Card>
          <Stethoscope size={24} color="var(--info)" />
          <h3 style={{ margin: '0.75rem 0 0.35rem', fontSize: '1rem' }}>Doctor & Triage Console</h3>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Call next patient, track consultation timers, record visit notes, or recall skipped tokens.
          </p>
        </Card>
        <Card>
          <ShieldCheck size={24} color="var(--warning)" />
          <h3 style={{ margin: '0.75rem 0 0.35rem', fontSize: '1rem' }}>Hospital Command & KPIs</h3>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Monitor department load, average wait times, consultation duration, and no-show rates.
          </p>
        </Card>
      </div>
    </div>
  );
}
