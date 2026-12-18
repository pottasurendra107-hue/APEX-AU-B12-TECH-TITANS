import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Badge, Card, EmptyState, LoadingCards } from '../../components/ui/Primitives';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const orgId = user?.organizationId?._id || user?.organizationId;
  const orgSlug = user?.organizationId?.slug || 'apex-care-hospital';
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!orgId) {
      setLoading(false);
      return;
    }
    api
      .get(`/analytics/${orgId}`)
      .then((res) => setAnalytics(res.data.data))
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [orgId]);

  if (loading) return <LoadingCards count={4} />;
  if (error) {
    return (
      <Card>
        <p style={{ color: 'var(--danger)' }}>{error}</p>
      </Card>
    );
  }

  const kpis = analytics?.kpis || {};
  const priorityEntries = Object.entries(analytics?.priorityBreakdown || {});

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Hospital Queue Analytics</h1>
          <p className="page-subtitle">
            Real-time OPD throughput, consultation metrics, and triage breakdown.
          </p>
        </div>
        <Link to={`/board/${orgSlug}`} className="btn btn-primary btn-sm">
          Open Live Command Board
        </Link>
      </div>

      <div className="grid grid-4" style={{ marginBottom: '1.25rem' }}>
        <Card>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Patients Today
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--primary)' }}>
            {kpis.totalPatientsToday ?? 0}
          </div>
        </Card>
        <Card>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Avg Wait Time
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--warning)' }}>
            {kpis.avgWaitMinutes ?? 0}m
          </div>
        </Card>
        <Card>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Avg Consultation
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--info)' }}>
            {kpis.avgConsultationMinutes ?? 0}m
          </div>
        </Card>
        <Card>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            No-Show / Completion
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800 }}>
            <span style={{ color: 'var(--danger)' }}>{kpis.noShowRate ?? 0}%</span> /{' '}
            <span style={{ color: 'var(--success)' }}>{kpis.completionRate ?? 0}%</span>
          </div>
        </Card>
      </div>

      <div className="grid grid-2">
        <Card title="Department-Wise Load">
          {!analytics?.serviceBreakdown?.length ? (
            <EmptyState title="No department data yet" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Code</th>
                    <th>Total</th>
                    <th>Waiting</th>
                    <th>Completed</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.serviceBreakdown.map((row) => (
                    <tr key={row._id}>
                      <td style={{ fontWeight: 600 }}>{row.serviceName || 'Unknown'}</td>
                      <td>{row.serviceCode || '-'}</td>
                      <td>{row.total}</td>
                      <td>{row.waiting}</td>
                      <td>{row.completed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Triage Priority Breakdown &amp; Daily Volume">
          {priorityEntries.length > 0 && (
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
              {priorityEntries.map(([level, count]) => (
                <div
                  key={level}
                  style={{
                    padding: '0.6rem 0.9rem',
                    borderRadius: '8px',
                    background: 'var(--surface-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                  }}
                >
                  <Badge status={level} />
                  <strong>{count}</strong>
                </div>
              ))}
            </div>
          )}

          {!analytics?.dailyVolume?.length ? (
            <EmptyState title="No daily volume recorded" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>OPD Tokens Issued</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.dailyVolume.map((d) => (
                    <tr key={d._id}>
                      <td>{d._id}</td>
                      <td style={{ fontWeight: 700 }}>{d.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
