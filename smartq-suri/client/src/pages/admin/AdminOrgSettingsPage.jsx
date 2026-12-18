import { useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card, LoadingCards } from '../../components/ui/Primitives';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export default function AdminOrgSettingsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const orgId = user?.organizationId?._id || user?.organizationId;

  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    api
      .get(`/organizations/${orgId}`)
      .then((res) => setOrg(res.data.data.organization))
      .catch((err) => addToast(extractErrorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, [orgId, addToast]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.patch(`/organizations/${orgId}`, {
        name: org.name,
        branchCode: org.branchCode,
        category: org.category,
        description: org.description,
        address: org.address,
        contactPhone: org.contactPhone,
        emergencyHelpline: org.emergencyHelpline,
        operatingHours: org.operatingHours,
        settings: org.settings,
      });
      setOrg(res.data.data.organization);
      addToast('Hospital settings saved', 'success');
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !org) return <LoadingCards />;

  return (
    <div style={{ maxWidth: '860px', margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Hospital &amp; OPD Settings</h1>
          <p className="page-subtitle">
            Branch Code: {org.branchCode || org.joinCode} · Slug: {org.slug}
          </p>
        </div>
      </div>

      <form onSubmit={handleSave}>
        <Card title="Hospital Profile &amp; OPD Policies">
          <div className="grid grid-2">
            <div className="form-group">
              <label className="form-label">Hospital Name</label>
              <input
                className="form-control"
                value={org.name}
                onChange={(e) => setOrg({ ...org, name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Branch Code</label>
              <input
                className="form-control"
                value={org.branchCode || ''}
                onChange={(e) => setOrg({ ...org, branchCode: e.target.value.toUpperCase() })}
              />
            </div>
          </div>
          <div className="grid grid-2">
            <div className="form-group">
              <label className="form-label">Contact Phone</label>
              <input
                className="form-control"
                value={org.contactPhone || ''}
                onChange={(e) => setOrg({ ...org, contactPhone: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Emergency Helpline</label>
              <input
                className="form-control"
                value={org.emergencyHelpline || ''}
                onChange={(e) => setOrg({ ...org, emergencyHelpline: e.target.value })}
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Address</label>
            <input
              className="form-control"
              value={org.address}
              onChange={(e) => setOrg({ ...org, address: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-control"
              rows={2}
              value={org.description}
              onChange={(e) => setOrg({ ...org, description: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', margin: '1rem 0' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <input
                type="checkbox"
                checked={org.settings?.allowWalkIns ?? true}
                onChange={(e) =>
                  setOrg({
                    ...org,
                    settings: { ...org.settings, allowWalkIns: e.target.checked },
                  })
                }
              />
              Allow Walk-In OPD Tokens
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <input
                type="checkbox"
                checked={org.settings?.autoConfirmAppointments ?? true}
                onChange={(e) =>
                  setOrg({
                    ...org,
                    settings: { ...org.settings, autoConfirmAppointments: e.target.checked },
                  })
                }
              />
              Auto-Confirm OPD Bookings
            </label>
          </div>

          <h3 style={{ fontSize: '1rem', marginTop: '1.25rem' }}>OPD Operating Hours</h3>
          <div className="grid">
            {DAYS.map((day) => {
              const sched = org.operatingHours?.[day] || { isOpen: false, open: '08:00', close: '18:00' };
              return (
                <div
                  key={day}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <strong style={{ width: '48px', textTransform: 'uppercase' }}>{day}</strong>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <input
                      type="checkbox"
                      checked={sched.isOpen}
                      onChange={(e) =>
                        setOrg({
                          ...org,
                          operatingHours: {
                            ...org.operatingHours,
                            [day]: { ...sched, isOpen: e.target.checked },
                          },
                        })
                      }
                    />
                    Open
                  </label>
                  <input
                    type="time"
                    className="form-control"
                    style={{ width: '130px' }}
                    value={sched.open}
                    disabled={!sched.isOpen}
                    onChange={(e) =>
                      setOrg({
                        ...org,
                        operatingHours: {
                          ...org.operatingHours,
                          [day]: { ...sched, open: e.target.value },
                        },
                      })
                    }
                  />
                  <span>to</span>
                  <input
                    type="time"
                    className="form-control"
                    style={{ width: '130px' }}
                    value={sched.close}
                    disabled={!sched.isOpen}
                    onChange={(e) =>
                      setOrg({
                        ...org,
                        operatingHours: {
                          ...org.operatingHours,
                          [day]: { ...sched, close: e.target.value },
                        },
                      })
                    }
                  />
                </div>
              );
            })}
          </div>

          <div style={{ marginTop: '1.5rem' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </Card>
      </form>
    </div>
  );
}
