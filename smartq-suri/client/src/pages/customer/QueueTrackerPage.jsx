import { useCallback, useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useOrgSocket } from '../../context/SocketContext';
import { Badge, Card, EmptyState, LoadingCards } from '../../components/ui/Primitives';

export default function QueueTrackerPage() {
  const { addToast } = useToast();
  const [orgs, setOrgs] = useState([]);
  const [services, setServices] = useState([]);
  const [organizationId, setOrganizationId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [triagePriority, setTriagePriority] = useState('walk-in');
  const [notes, setNotes] = useState('');
  const [myEntries, setMyEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);

  const loadMyQueue = useCallback(async () => {
    try {
      const res = await api.get('/queue/my');
      setMyEntries(res.data.data.entries);
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    api.get('/organizations').then((res) => {
      const list = res.data.data.organizations;
      setOrgs(list);
      if (list.length > 0) setOrganizationId(list[0]._id);
    });
    loadMyQueue();
    const timer = setInterval(loadMyQueue, 5000);
    return () => clearInterval(timer);
  }, [loadMyQueue]);

  useEffect(() => {
    if (!organizationId) return;
    api.get(`/organizations/${organizationId}/services`).then((res) => {
      const list = res.data.data.services;
      setServices(list);
      if (list.length > 0) setServiceId(list[0]._id);
    });
  }, [organizationId]);

  useOrgSocket(organizationId, loadMyQueue);

  const handleJoin = async (e) => {
    e.preventDefault();
    setJoining(true);
    try {
      const res = await api.post('/queue/join', {
        organizationId,
        serviceId,
        triagePriority,
        notes,
      });
      addToast(`Issued OPD token ${res.data.data.entry.tokenNumber}!`, 'success');
      setNotes('');
      loadMyQueue();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setJoining(false);
    }
  };

  const handleLeave = async (id) => {
    try {
      await api.post(`/queue/${id}/cancel`, {});
      addToast('Left the OPD queue', 'info');
      loadMyQueue();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingCards />;

  const calledEntries = myEntries.filter((e) => e.status === 'called');

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Live OPD Queue Tracker</h1>
          <p className="page-subtitle">
            Get a walk-in token or track your live position and room assignment.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadMyQueue}>
          Refresh Status
        </button>
      </div>

      {calledEntries.map((t) => (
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
            Token {t.tokenNumber} is CALLED! Proceed to{' '}
            {t.counterId?.roomNumber || t.counterId?.name || 'Consultation Room'}.
          </span>
        </div>
      ))}

      <div className="grid grid-2">
        <Card title="Join Walk-In OPD Queue">
          <form onSubmit={handleJoin}>
            <div className="form-group">
              <label className="form-label">Hospital</label>
              <select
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
              <label className="form-label">Medical Department</label>
              <select
                className="form-control"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                required
              >
                {services.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.code} · ~{s.avgConsultationMinutes || 15}m/patient)
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Queue Category</label>
              <select
                className="form-control"
                value={triagePriority}
                onChange={(e) => setTriagePriority(e.target.value)}
              >
                <option value="walk-in">Standard Walk-In</option>
                <option value="priority">Priority (Senior Citizen / Pregnant / Differently Abled)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Symptoms / Reason (optional)</label>
              <input
                className="form-control"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Brief reason for visit"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={joining || !serviceId}>
              {joining ? 'Issuing Token...' : 'Get Digital OPD Token'}
            </button>
          </form>
        </Card>

        <Card title="Today's Digital Tokens">
          {myEntries.length === 0 ? (
            <EmptyState title="No tokens today" description="Join a department queue on the left." />
          ) : (
            <div className="grid">
              {myEntries.map((entry) => (
                <div
                  key={entry._id}
                  style={{
                    padding: '1rem',
                    border: '1px solid var(--border)',
                    borderRadius: '10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '1rem',
                  }}
                >
                  <div>
                    <div className="token-display" style={{ fontSize: '1.6rem' }}>
                      {entry.tokenNumber}
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      {entry.serviceId?.name} · {entry.organizationId?.name}
                    </div>
                    {(entry.status === 'waiting' || entry.status === 're-queued') && (
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        Position #{entry.position} · Est. wait ~{entry.estimatedWaitMinutes} min
                      </div>
                    )}
                    {entry.counterId && (
                      <div style={{ fontSize: '0.84rem', color: 'var(--primary)', fontWeight: 600 }}>
                        Room: {entry.counterId.roomNumber || entry.counterId.name}
                      </div>
                    )}
                    {entry.doctorPrescriptionNotes && (
                      <div style={{ fontSize: '0.82rem', color: 'var(--success)', marginTop: '0.25rem' }}>
                        Doctor Notes: {entry.doctorPrescriptionNotes}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.45rem' }}>
                    <Badge status={entry.status} />
                    <Badge status={entry.triagePriority} />
                    {['waiting', 're-queued', 'called', 'hold'].includes(entry.status) && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleLeave(entry._id)}
                      >
                        Leave
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
