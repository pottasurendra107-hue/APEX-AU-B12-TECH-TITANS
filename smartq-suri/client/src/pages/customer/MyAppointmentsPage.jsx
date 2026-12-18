import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Badge, Card, EmptyState, LoadingCards, Modal } from '../../components/ui/Primitives';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function MyAppointmentsPage() {
  const { addToast } = useToast();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState(todayIso());
  const [slots, setSlots] = useState([]);
  const [newTime, setNewTime] = useState('');

  const loadAppointments = useCallback(async () => {
    try {
      const res = await api.get('/appointments');
      setAppointments(res.data.data.appointments);
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  useEffect(() => {
    if (!rescheduleTarget) return;
    api
      .get('/appointments/slots', {
        params: {
          organizationId: rescheduleTarget.organizationId?._id || rescheduleTarget.organizationId,
          serviceId: rescheduleTarget.serviceId?._id || rescheduleTarget.serviceId,
          date: newDate,
        },
      })
      .then((res) => setSlots(res.data.data.slots || []))
      .catch(() => setSlots([]));
  }, [rescheduleTarget, newDate]);

  const handleCancel = async (id) => {
    try {
      await api.patch(`/appointments/${id}/status`, { status: 'cancelled' });
      addToast('Appointment cancelled', 'success');
      loadAppointments();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCheckIn = async (id) => {
    try {
      const res = await api.post(`/appointments/${id}/check-in`);
      addToast(`Checked in! OPD Token: ${res.data.data.queueEntry.tokenNumber}`, 'success');
      loadAppointments();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget || !newTime) return;
    try {
      await api.patch(`/appointments/${rescheduleTarget._id}/reschedule`, {
        scheduledDate: newDate,
        startTime: newTime,
      });
      addToast('Appointment rescheduled', 'success');
      setRescheduleTarget(null);
      loadAppointments();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingCards />;

  const today = todayIso();

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My OPD Visits &amp; Appointments</h1>
          <p className="page-subtitle">Check in upon arrival to receive your live OPD queue token.</p>
        </div>
        <Link to="/customer/book" className="btn btn-primary">
          Book OPD Slot
        </Link>
      </div>

      <Card>
        {appointments.length === 0 ? (
          <EmptyState
            title="No OPD appointments yet"
            description="Book your first consultation slot to get started."
            action={
              <Link to="/customer/book" className="btn btn-primary btn-sm">
                Book Appointment
              </Link>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date &amp; Time</th>
                  <th>Department</th>
                  <th>Doctor</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => {
                  const canModify = ['booked', 'pending', 'confirmed'].includes(appt.status);
                  return (
                    <tr key={appt._id}>
                      <td>
                        <strong>{appt.scheduledDate}</strong> {appt.startTime}–{appt.endTime}
                      </td>
                      <td>{appt.serviceId?.name}</td>
                      <td>{appt.assignedStaffId?.name || 'Any Available'}</td>
                      <td>{appt.visitType}</td>
                      <td>
                        <Badge status={appt.status} />
                      </td>
                      <td style={{ display: 'flex', gap: '0.4rem' }}>
                        {canModify && appt.scheduledDate === today && (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => handleCheckIn(appt._id)}
                          >
                            Check In
                          </button>
                        )}
                        {canModify && (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setRescheduleTarget(appt);
                                setNewDate(appt.scheduledDate);
                                setNewTime('');
                              }}
                            >
                              Reschedule
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleCancel(appt._id)}
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(rescheduleTarget)}
        title="Reschedule OPD Appointment"
        onClose={() => setRescheduleTarget(null)}
      >
        <form onSubmit={handleReschedule}>
          <div className="form-group">
            <label className="form-label">New Date</label>
            <input
              type="date"
              className="form-control"
              min={today}
              value={newDate}
              onChange={(e) => {
                setNewDate(e.target.value);
                setNewTime('');
              }}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Available Slots</label>
            <div className="slots-grid">
              {slots.map((s) => (
                <button
                  key={s.startTime}
                  type="button"
                  disabled={!s.available}
                  className={`slot-btn ${newTime === s.startTime ? 'selected' : ''}`}
                  onClick={() => setNewTime(s.startTime)}
                >
                  {s.startTime}
                </button>
              ))}
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={!newTime}>
            Save New Time
          </button>
        </form>
      </Modal>
    </div>
  );
}
