import { useCallback, useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Badge, Card, LoadingCards } from '../../components/ui/Primitives';

export default function AdminStaffPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const orgId = user?.organizationId?._id || user?.organizationId;

  const [staff, setStaff] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'staff',
    specialization: '',
    departmentId: '',
    phone: '',
  });

  const loadData = useCallback(async () => {
    if (!orgId) return;
    try {
      const [stRes, deptRes] = await Promise.all([
        api.get('/auth/staff'),
        api.get(`/organizations/${orgId}/services`),
      ]);
      setStaff(stRes.data.data.staff);
      const depts = deptRes.data.data.services;
      setDepartments(depts);
      setForm((prev) => ({ ...prev, departmentId: prev.departmentId || depts[0]?._id || '' }));
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [orgId, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/staff', {
        ...form,
        departmentId: form.departmentId || null,
      });
      addToast('Doctor / Staff account created', 'success');
      setForm({
        name: '',
        email: '',
        password: '',
        role: 'staff',
        specialization: '',
        departmentId: departments[0]?._id || '',
        phone: '',
      });
      loadData();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleToggleActive = async (member) => {
    try {
      await api.patch(`/auth/staff/${member._id}`, { isActive: !member.isActive });
      addToast('Staff account updated', 'success');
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
          <h1 className="page-title">Doctors &amp; Hospital Staff</h1>
          <p className="page-subtitle">Add doctors, nurses, or receptionists and assign departments.</p>
        </div>
      </div>

      <div className="grid grid-2">
        <Card title="Add Doctor / Staff Member">
          <form onSubmit={handleCreate}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                className="form-control"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                placeholder="Dr. Sarah Lee"
              />
            </div>
            <div className="grid grid-2">
              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Initial Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  minLength={8}
                  required
                />
              </div>
            </div>
            <div className="grid grid-2">
              <div className="form-group">
                <label className="form-label">Specialization / Title</label>
                <input
                  className="form-control"
                  value={form.specialization}
                  onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                  placeholder="e.g. Pediatrician"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Department</label>
                <select
                  className="form-control"
                  value={form.departmentId}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                >
                  <option value="">General / Reception</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Role</label>
              <select
                className="form-control"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="staff">Doctor / Nurse / Receptionist (Staff)</option>
                <option value="admin">Hospital Admin</option>
              </select>
            </div>
            <button type="submit" className="btn btn-primary">
              Create Staff Account
            </button>
          </form>
        </Card>

        <Card title="Hospital Clinical &amp; Ops Team">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Department</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((m) => (
                  <tr key={m._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{m.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {m.specialization || m.email}
                      </div>
                    </td>
                    <td>{m.departmentId?.name || '-'}</td>
                    <td>
                      <Badge variant="primary">{m.role}</Badge>
                    </td>
                    <td>
                      <Badge variant={m.isActive ? 'success' : 'danger'}>
                        {m.isActive ? 'Active' : 'Disabled'}
                      </Badge>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleToggleActive(m)}
                      >
                        {m.isActive ? 'Disable' : 'Enable'}
                      </button>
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
