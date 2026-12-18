import { useCallback, useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Badge, Card, LoadingCards } from '../../components/ui/Primitives';

export default function AdminServicesCountersPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const orgId = user?.organizationId?._id || user?.organizationId;

  const [services, setServices] = useState([]);
  const [counters, setCounters] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);

  const [svcForm, setSvcForm] = useState({
    name: '',
    code: '',
    durationMinutes: 15,
    avgConsultationMinutes: 15,
    maxDailyCapacity: 100,
    fee: 50,
  });

  const [ctrForm, setCtrForm] = useState({
    name: '',
    roomNumber: '',
    number: 1,
    departmentId: '',
    assignedStaffId: '',
    status: 'open',
  });

  const loadData = useCallback(async () => {
    if (!orgId) return;
    try {
      const [sRes, cRes, stRes] = await Promise.all([
        api.get(`/organizations/${orgId}/services`, { params: { includeInactive: true } }),
        api.get(`/organizations/${orgId}/counters`, { params: { includeInactive: true } }),
        api.get('/auth/staff'),
      ]);
      const svcList = sRes.data.data.services;
      setServices(svcList);
      const ctrList = cRes.data.data.counters;
      setCounters(ctrList);
      setStaff(stRes.data.data.staff);
      setCtrForm((prev) => ({
        ...prev,
        number: ctrList.length + 1,
        departmentId: prev.departmentId || svcList[0]?._id || '',
      }));
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [orgId, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateService = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/organizations/${orgId}/services`, {
        ...svcForm,
        durationMinutes: Number(svcForm.durationMinutes),
        avgConsultationMinutes: Number(svcForm.avgConsultationMinutes),
        maxDailyCapacity: Number(svcForm.maxDailyCapacity),
        fee: Number(svcForm.fee),
      });
      addToast('Department created', 'success');
      setSvcForm({
        name: '',
        code: '',
        durationMinutes: 15,
        avgConsultationMinutes: 15,
        maxDailyCapacity: 100,
        fee: 50,
      });
      loadData();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleToggleService = async (svc) => {
    try {
      await api.patch(`/organizations/services/${svc._id}`, { isActive: !svc.isActive });
      addToast('Department updated', 'success');
      loadData();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCreateCounter = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/organizations/${orgId}/counters`, {
        ...ctrForm,
        number: Number(ctrForm.number),
        departmentId: ctrForm.departmentId || null,
        serviceIds: ctrForm.departmentId ? [ctrForm.departmentId] : [],
        assignedStaffId: ctrForm.assignedStaffId || null,
      });
      addToast('OPD Room created', 'success');
      setCtrForm({
        name: '',
        roomNumber: '',
        number: counters.length + 2,
        departmentId: services[0]?._id || '',
        assignedStaffId: '',
        status: 'open',
      });
      loadData();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingCards />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Medical Departments &amp; OPD Rooms</h1>
          <p className="page-subtitle">
            Manage clinical departments, consultation fees, token limits, and OPD rooms.
          </p>
        </div>
      </div>

      <div className="grid grid-2">
        <Card title="Medical Departments">
          <form onSubmit={handleCreateService} style={{ marginBottom: '1.25rem' }}>
            <div className="grid grid-2">
              <div className="form-group">
                <label className="form-label">Department Name</label>
                <input
                  className="form-control"
                  value={svcForm.name}
                  onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })}
                  required
                  placeholder="e.g. Dermatology"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Token Prefix Code</label>
                <input
                  className="form-control"
                  value={svcForm.code}
                  onChange={(e) => setSvcForm({ ...svcForm, code: e.target.value.toUpperCase() })}
                  required
                  maxLength={8}
                  placeholder="e.g. DERM"
                />
              </div>
            </div>
            <div className="grid grid-3">
              <div className="form-group">
                <label className="form-label">Avg Consult (min)</label>
                <input
                  type="number"
                  className="form-control"
                  value={svcForm.avgConsultationMinutes}
                  onChange={(e) =>
                    setSvcForm({
                      ...svcForm,
                      avgConsultationMinutes: e.target.value,
                      durationMinutes: e.target.value,
                    })
                  }
                  min={5}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Daily Token Limit</label>
                <input
                  type="number"
                  className="form-control"
                  value={svcForm.maxDailyCapacity}
                  onChange={(e) => setSvcForm({ ...svcForm, maxDailyCapacity: e.target.value })}
                  min={1}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Fee ($)</label>
                <input
                  type="number"
                  className="form-control"
                  value={svcForm.fee}
                  onChange={(e) => setSvcForm({ ...svcForm, fee: e.target.value })}
                  min={0}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-sm">
              Add Department
            </button>
          </form>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Department</th>
                  <th>Avg</th>
                  <th>Fee</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {services.map((s) => (
                  <tr key={s._id}>
                    <td style={{ fontWeight: 700 }}>{s.code}</td>
                    <td>{s.name}</td>
                    <td>{s.avgConsultationMinutes || s.durationMinutes}m</td>
                    <td>${s.fee || 0}</td>
                    <td>
                      <Badge variant={s.isActive ? 'success' : 'neutral'}>
                        {s.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleToggleService(s)}
                      >
                        {s.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="OPD Rooms &amp; Counters">
          <form onSubmit={handleCreateCounter} style={{ marginBottom: '1.25rem' }}>
            <div className="grid grid-3">
              <div className="form-group">
                <label className="form-label">Room Code</label>
                <input
                  className="form-control"
                  value={ctrForm.roomNumber}
                  onChange={(e) => setCtrForm({ ...ctrForm, roomNumber: e.target.value })}
                  required
                  placeholder="OPD-202"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Display Name</label>
                <input
                  className="form-control"
                  value={ctrForm.name}
                  onChange={(e) => setCtrForm({ ...ctrForm, name: e.target.value })}
                  required
                  placeholder="OPD-202 Dermatology"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Room #</label>
                <input
                  type="number"
                  className="form-control"
                  value={ctrForm.number}
                  onChange={(e) => setCtrForm({ ...ctrForm, number: e.target.value })}
                  min={1}
                  required
                />
              </div>
            </div>
            <div className="grid grid-2">
              <div className="form-group">
                <label className="form-label">Department</label>
                <select
                  className="form-control"
                  value={ctrForm.departmentId}
                  onChange={(e) => setCtrForm({ ...ctrForm, departmentId: e.target.value })}
                >
                  {services.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Assigned Doctor / Staff</label>
                <select
                  className="form-control"
                  value={ctrForm.assignedStaffId}
                  onChange={(e) => setCtrForm({ ...ctrForm, assignedStaffId: e.target.value })}
                >
                  <option value="">Unassigned</option>
                  {staff.map((st) => (
                    <option key={st._id} value={st._id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-sm">
              Add OPD Room
            </button>
          </form>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Room</th>
                  <th>Department</th>
                  <th>Doctor / Staff</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {counters.map((c) => (
                  <tr key={c._id}>
                    <td style={{ fontWeight: 700 }}>{c.roomNumber || c.name}</td>
                    <td>{c.departmentId?.name || c.serviceIds?.[0]?.name || '-'}</td>
                    <td>{c.assignedStaffId?.name || 'Unassigned'}</td>
                    <td>
                      <Badge status={c.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
