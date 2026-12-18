import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, extractErrorMessage } from '../../api/client';
import { useOrgSocket } from '../../context/SocketContext';
import { Badge, Card, EmptyState, LoadingCards } from '../../components/ui/Primitives';

export default function LiveBoardPage() {
  const { orgSlug } = useParams();
  const [org, setOrg] = useState(null);
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBoard = useCallback(async () => {
    try {
      const orgRes = await api.get(`/organizations/${orgSlug}`);
      const orgData = orgRes.data.data.organization;
      setOrg(orgData);
      const boardRes = await api.get(`/queue/board/${orgData._id}`);
      setBoard(boardRes.data.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [orgSlug]);

  useEffect(() => {
    loadBoard();
    const timer = setInterval(loadBoard, 5000);
    return () => clearInterval(timer);
  }, [loadBoard]);

  useOrgSocket(org?._id, loadBoard);

  if (loading) return <LoadingCards />;
  if (error) {
    return (
      <Card>
        <p style={{ color: 'var(--danger)' }}>{error}</p>
      </Card>
    );
  }

  const nowServing =
    board?.entries?.filter((e) => ['called', 'in-consultation'].includes(e.status)) || [];
  const waiting =
    board?.entries?.filter((e) => ['waiting', 're-queued'].includes(e.status)) || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{org?.name} — Live Hospital Command Board</h1>
          <p className="page-subtitle">
            OPD Lobby Display · {board?.dateKey} · Auto-syncs every 5s &amp; via WebSocket
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadBoard}>
          Refresh Now
        </button>
      </div>

      <div className="grid grid-4" style={{ marginBottom: '1.25rem' }}>
        {board?.counters?.map((room) => {
          const activeToken = nowServing.find(
            (e) => (e.counterId?._id || e.counterId) === room._id
          );
          return (
            <Card key={room._id} title={room.roomNumber || room.name} actions={<Badge status={room.status} />}>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                {room.departmentId?.name || 'OPD'} · {room.assignedStaffId?.name || 'Unassigned'}
              </div>
              {activeToken ? (
                <div style={{ padding: '0.65rem', background: 'var(--primary-soft)', borderRadius: '8px' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)' }}>
                    NOW SERVING
                  </div>
                  <div className="token-display" style={{ fontSize: '1.5rem' }}>
                    {activeToken.tokenNumber}
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>Ready for next patient</div>
              )}
            </Card>
          );
        })}
      </div>

      <div className="grid grid-2">
        <Card title={`Now Calling / In Consultation (${nowServing.length})`}>
          {nowServing.length === 0 ? (
            <EmptyState title="No tokens currently called" />
          ) : (
            <div className="grid">
              {nowServing.map((entry) => (
                <div
                  key={entry._id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.85rem 1rem',
                    borderRadius: '10px',
                    background: 'var(--primary-soft)',
                  }}
                >
                  <div>
                    <div className="token-display" style={{ fontSize: '1.65rem' }}>
                      {entry.tokenNumber}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      {entry.serviceId?.name}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700 }}>
                      {entry.counterId?.roomNumber || entry.counterId?.name || 'OPD Room'}
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
                      <Badge status={entry.triagePriority} />
                      <Badge status={entry.status} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title={`Next Up in Queue (${waiting.length})`}>
          {waiting.length === 0 ? (
            <EmptyState title="Waiting queue is empty" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Token</th>
                    <th>Department</th>
                    <th>Priority</th>
                    <th>Est. Wait</th>
                  </tr>
                </thead>
                <tbody>
                  {waiting.map((entry) => (
                    <tr key={entry._id}>
                      <td style={{ fontWeight: 700 }}>{entry.tokenNumber}</td>
                      <td>{entry.serviceId?.name}</td>
                      <td>
                        <Badge status={entry.triagePriority} />
                      </td>
                      <td>~{entry.estimatedWaitMinutes} min</td>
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
