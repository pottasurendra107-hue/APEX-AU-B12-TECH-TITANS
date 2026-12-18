import { useCallback, useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useOrgSocket } from '../../context/SocketContext';
import { Badge, Card, EmptyState, LoadingCards } from '../../components/ui/Primitives';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function StaffSchedulePage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const orgId = user?.organizationId?._id || user?.organizationId;

  const [date, setDate] = useState(todayIso());
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadSchedule = useCallback(async () => {
    try {
      const res = await api.get('/appointments', { params: { date } });
      setAppointments(res.data.data.appointments);
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [date, addToast]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  useOrgSocket(orgId, loadSchedule);

  const handleCheckIn = async (id) => {
    try {
      const res = await api.post(`/appointments/${id}/check-in`);
      addToast(`Checked in! OPD Token: ${res.data.data.queueEntry.tokenNumber}`, 'success');
      loadSchedule();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleStatus = async (id, status) => {
    try {
      await api.patch(`/appointments/${id}/status`, { status });
      addToast(`Appointment marked ${status}`, 'info');
      loadSchedule();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingCards />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Daily OPD Schedule</h1>
          <p className="page-subtitle">Check in arriving patients into the live OPD queue.</p>
        </div>
        <input
          type="date"
          className="form-control"
          style={{ width: 'auto' }}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      <Card>
        {appointments.length === 0 ? (
          <EmptyState title="No OPD appointments for this date" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Patient</th>
                  <th>Department</th>
                  <th>Doctor</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => (
                  <tr key={appt._id}>
                    <td>
                      <strong>{appt.startTime}</strong> – {appt.endTime}
                    </td>
                    <td>
                      <div>{appt.customerId?.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {appt.customerId?.patientId}
                      </div>
                    </td>
                    <td>{appt.serviceId?.name}</td>
                    <td>{appt.assignedStaffId?.name || 'Any'}</td>
                    <td>{appt.visitType}</td>
                    <td>
                      <Badge status={appt.status} />
                    </td>
                    <td style={{ display: 'flex', gap: '0.4rem' }}>
                      {['booked', 'pending', 'confirmed'].includes(appt.status) && (
                        <>
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => handleCheckIn(appt._id)}
                          >
                            Check In to Queue
                          </button>
                          <button
                            type="button"
                            className="btn btn-warning btn-sm"
                            onClick={() => handleStatus(appt._id, 'no-show')}
                          >
                            No-Show
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleStatus(appt._id, 'cancelled')}
                          >
                            Cancel
                          </button>
                        </>
                      )}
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
