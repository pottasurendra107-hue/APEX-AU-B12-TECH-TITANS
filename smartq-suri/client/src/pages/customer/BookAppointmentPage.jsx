import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card, EmptyState } from '../../components/ui/Primitives';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function BookAppointmentPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [orgs, setOrgs] = useState([]);
  const [services, setServices] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [organizationId, setOrganizationId] = useState(searchParams.get('org') || '');
  const [serviceId, setServiceId] = useState('');
  const [assignedStaffId, setAssignedStaffId] = useState('');
  const [visitType, setVisitType] = useState('new-visit');
  const [date, setDate] = useState(todayIso());
  const [slotsData, setSlotsData] = useState(null);
  const [selectedTime, setSelectedTime] = useState('');
  const [notes, setNotes] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get('/organizations').then((res) => {
      const list = res.data.data.organizations;
      setOrgs(list);
      if (!organizationId && list.length > 0) {
        setOrganizationId(list[0]._id);
      }
    });
  }, []);

  useEffect(() => {
    if (!organizationId) return;
    setServiceId('');
    setSlotsData(null);
    setSelectedTime('');
    Promise.all([
      api.get(`/organizations/${organizationId}/services`),
      api.get(`/organizations/${organizationId}/doctors`),
    ]).then(([svcRes, docRes]) => {
      const svcList = svcRes.data.data.services;
      setServices(svcList);
      setDoctors(docRes.data.data.doctors);
      if (svcList.length > 0) setServiceId(svcList[0]._id);
    });
  }, [organizationId]);

  useEffect(() => {
    if (!serviceId) return;
    const deptDoctors = doctors.filter(
      (d) => (d.departmentId?._id || d.departmentId) === serviceId
    );
    setAssignedStaffId(deptDoctors[0]?._id || '');
  }, [serviceId, doctors]);

  useEffect(() => {
    if (!organizationId || !serviceId || !date) return;
    setLoadingSlots(true);
    setSelectedTime('');
    api
      .get('/appointments/slots', { params: { organizationId, serviceId, date } })
      .then((res) => setSlotsData(res.data.data))
      .catch((err) => addToast(extractErrorMessage(err), 'error'))
      .finally(() => setLoadingSlots(false));
  }, [organizationId, serviceId, date, addToast]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedTime) return;
    setSubmitting(true);
    try {
      await api.post('/appointments', {
        organizationId,
        serviceId,
        assignedStaffId: assignedStaffId || null,
        scheduledDate: date,
        startTime: selectedTime,
        visitType,
        notes,
      });
      addToast('OPD Appointment booked successfully!', 'success');
      navigate('/customer/appointments');
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const deptDoctors = doctors.filter(
    (d) => !serviceId || (d.departmentId?._id || d.departmentId) === serviceId
  );

  return (
    <div style={{ maxWidth: '820px', margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Book OPD Appointment</h1>
          <p className="page-subtitle">
            Select hospital, medical department, doctor, date, and available consultation slot.
          </p>
        </div>
      </div>

      <Card>
        <form onSubmit={handleBook}>
          <div className="grid grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="book-org">
                Hospital / Branch
              </label>
              <select
                id="book-org"
                className="form-control"
                value={organizationId}
                onChange={(e) => setOrganizationId(e.target.value)}
                required
              >
                {orgs.map((o) => (
                  <option key={o._id} value={o._id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="book-service">
                Medical Department
              </label>
              <select
                id="book-service"
                className="form-control"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                required
              >
                {services.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.durationMinutes} min · ${s.fee || 0})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-3">
            <div className="form-group">
              <label className="form-label" htmlFor="book-doctor">
                Doctor (Optional)
              </label>
              <select
                id="book-doctor"
                className="form-control"
                value={assignedStaffId}
                onChange={(e) => setAssignedStaffId(e.target.value)}
              >
                <option value="">Any Available Doctor</option>
                {(deptDoctors.length > 0 ? deptDoctors : doctors).map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name} {d.specialization ? `(${d.specialization})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="book-visit-type">
                Visit Type
              </label>
              <select
                id="book-visit-type"
                className="form-control"
                value={visitType}
                onChange={(e) => setVisitType(e.target.value)}
              >
                <option value="new-visit">New Consultation</option>
                <option value="follow-up">Follow-up Visit</option>
                <option value="lab-test">Diagnostics / Lab Test</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="book-date">
                Date
              </label>
              <input
                id="book-date"
                type="date"
                className="form-control"
                min={todayIso()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Available Consultation Slots</label>
            {loadingSlots ? (
              <p style={{ color: 'var(--text-muted)' }}>Checking OPD availability...</p>
            ) : !slotsData?.isOpen || slotsData?.slots?.length === 0 ? (
              <EmptyState title="No slots available" description="OPD is closed or no slots remain on this date." />
            ) : (
              <div className="slots-grid">
                {slotsData.slots.map((slot) => (
                  <button
                    key={slot.startTime}
                    type="button"
                    disabled={!slot.available}
                    className={`slot-btn ${selectedTime === slot.startTime ? 'selected' : ''}`}
                    onClick={() => setSelectedTime(slot.startTime)}
                  >
                    {slot.startTime}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="book-notes">
              Symptoms / Chief Complaint (optional)
            </label>
            <textarea
              id="book-notes"
              className="form-control"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe symptoms or reason for visit..."
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={!selectedTime || submitting}
          >
            {submitting ? 'Booking...' : selectedTime ? `Confirm ${selectedTime} OPD Slot` : 'Select a Slot'}
          </button>
        </form>
      </Card>
    </div>
  );
}
