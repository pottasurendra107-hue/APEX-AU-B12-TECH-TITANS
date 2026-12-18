import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Calendar, Clock, PlusCircle } from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Badge, Card, EmptyState, LoadingCards } from '../../components/ui/Primitives';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [queueEntries, setQueueEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const [apptRes, queueRes] = await Promise.all([
        api.get('/appointments'),
        api.get('/queue/my', { params: { history: true } }),
      ]);
      setAppointments(apptRes.data.data.appointments);
      setQueueEntries(queueRes.data.data.entries);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const timer = setInterval(loadDashboard, 5000);
    return () => clearInterval(timer);
  }, [loadDashboard]);

  if (loading) return <LoadingCards />;

  const activeTokens = queueEntries.filter((e) =>
    ['waiting', 're-queued', 'called', 'in-consultation', 'hold'].includes(e.status)
  );
  const calledTokens = activeTokens.filter((e) => e.status === 'called');
  const completedVisits = queueEntries.filter((e) => e.status === 'completed');
  const upcomingAppts = appointments.filter((a) =>
    ['booked', 'pending', 'confirmed', 'checked-in'].includes(a.status)
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Patient Portal — {user?.name}</h1>
          <p className="page-subtitle">
            MRN: <strong>{user?.patientId || 'Pending'}</strong>
            {user?.age ? ` · Age ${user.age}` : ''}
            {user?.bloodGroup ? ` · Blood Group ${user.bloodGroup}` : ''}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link to="/customer/book" className="btn btn-primary">
            <PlusCircle size={16} /> Book OPD Appointment
          </Link>
          <Link to="/customer/queue" className="btn btn-secondary">
            <Clock size={16} /> Walk-In Token
          </Link>
        </div>
      </div>

      {calledTokens.map((t) => (
        <div
          key={t._id}
          role="alert"
          style={{
            background: '#dbeafe',
            border: '2px solid var(--primary)',
            color: '#1e3a8a',
            padding: '1rem 1.25rem',
            borderRadius: '12px',
            marginBottom: '1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            fontWeight: 700,
          }}
        >
          <BellRing size={22} />
          <span>
            YOUR TOKEN {t.tokenNumber} IS CALLED! Please proceed to{' '}
            {t.counterId?.roomNumber || t.counterId?.name || 'the OPD consultation room'}.
          </span>
        </div>
      ))}

      {error && (
        <Card>
          <p style={{ color: 'var(--danger)' }}>{error}</p>
        </Card>
      )}

      <div className="grid grid-2" style={{ marginBottom: '1.25rem' }}>
        <Card
          title="Active OPD Queue Tokens"
          actions={
            <Link to="/customer/queue" className="btn btn-secondary btn-sm">
              Live Tracker
            </Link>
          }
        >
          {activeTokens.length === 0 ? (
            <EmptyState
              title="No active tokens"
              description="Join a department walk-in queue or check in for an appointment."
            />
          ) : (
            <div className="grid">
              {activeTokens.map((entry) => (
                <div
                  key={entry._id}
                  style={{
                    padding: '1rem',
                    borderRadius: '10px',
                    background: 'var(--surface-muted)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div className="token-display" style={{ fontSize: '1.6rem' }}>
                      {entry.tokenNumber}
                    </div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                      {entry.serviceId?.name} · {entry.organizationId?.name}
                    </div>
                    {(entry.status === 'waiting' || entry.status === 're-queued') && (
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        Position #{entry.position} · ~{entry.estimatedWaitMinutes} min wait
                      </div>
                    )}
                    {entry.counterId && (
                      <div style={{ fontSize: '0.82rem', color: 'var(--primary)', fontWeight: 600 }}>
                        Room: {entry.counterId.roomNumber || entry.counterId.name}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-end' }}>
                    <Badge status={entry.status} />
                    <Badge status={entry.triagePriority} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Upcoming OPD Appointments"
          actions={
            <Link to="/customer/appointments" className="btn btn-secondary btn-sm">
              Manage Visits
            </Link>
          }
        >
          {upcomingAppts.length === 0 ? (
            <EmptyState
              title="No upcoming appointments"
              description="Book an OPD consultation slot with your preferred doctor."
              action={
                <Link to="/customer/book" className="btn btn-primary btn-sm">
                  Book Now
                </Link>
              }
            />
          ) : (
            <div className="grid">
              {upcomingAppts.slice(0, 4).map((appt) => (
                <div
                  key={appt._id}
                  style={{
                    padding: '0.85rem',
                    border: '1px solid var(--border)',
                    borderRadius: '10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{appt.serviceId?.name}</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                      {appt.assignedStaffId ? `${appt.assignedStaffId.name} · ` : ''}
                      {appt.visitType}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        fontSize: '0.82rem',
                        marginTop: '0.25rem',
                      }}
                    >
                      <Calendar size={14} /> {appt.scheduledDate} at {appt.startTime}
                    </div>
                  </div>
                  <Badge status={appt.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card title="Recent Completed Visits & Doctor Notes">
        {completedVisits.length === 0 ? (
          <EmptyState title="No completed consultations yet" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Token</th>
                  <th>Department</th>
                  <th>Doctor / Visit Notes</th>
                </tr>
              </thead>
              <tbody>
                {completedVisits.slice(0, 6).map((v) => (
                  <tr key={v._id}>
                    <td>{v.dateKey}</td>
                    <td style={{ fontWeight: 700 }}>{v.tokenNumber}</td>
                    <td>{v.serviceId?.name}</td>
                    <td style={{ whiteSpace: 'normal', maxWidth: '420px' }}>
                      {v.doctorPrescriptionNotes || v.notes || 'Consultation completed'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
