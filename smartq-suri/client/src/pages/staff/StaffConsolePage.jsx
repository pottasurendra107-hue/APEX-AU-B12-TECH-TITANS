import { useCallback, useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useOrgSocket } from '../../context/SocketContext';
import { Badge, Card, EmptyState, LoadingCards, Modal } from '../../components/ui/Primitives';

function formatElapsed(startedAt) {
  if (!startedAt) return '00:00';
  const secs = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
  const m = String(Math.floor(secs / 60)).padStart(2, '0');
  const s = String(secs % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export default function StaffConsolePage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const orgId = user?.organizationId?._id || user?.organizationId;
  const [board, setBoard] = useState(null);
  const [selectedCounterId, setSelectedCounterId] = useState('');
  const [loading, setLoading] = useState(true);
  const [, setTick] = useState(0);

  // Complete visit modal
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [prescriptionNotes, setPrescriptionNotes] = useState('');

  // Receptionist Walk-In & Triage Desk modal
  const [triageModalOpen, setTriageModalOpen] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [triageDeptId, setTriageDeptId] = useState('');
  const [triagePriority, setTriagePriority] = useState('walk-in');
  const [triageNotes, setTriageNotes] = useState('');
  const [newPatientMode, setNewPatientMode] = useState(false);
  const [newPatient, setNewPatient] = useState({ name: '', email: '', phone: '', age: '', gender: '' });

  const loadBoard = useCallback(async () => {
    if (!orgId) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get(`/queue/board/${orgId}`);
      const data = res.data.data;
      setBoard(data);
      setSelectedCounterId((prev) => {
        if (prev && data.counters.some((c) => c._id === prev)) return prev;
        const assigned = data.counters.find(
          (c) => (c.assignedStaffId?._id || c.assignedStaffId) === user?._id
        );
        return assigned?._id || data.counters[0]?._id || '';
      });
      if (!triageDeptId && data.services?.length > 0) {
        setTriageDeptId(data.services[0]._id);
      }
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [orgId, user?._id, triageDeptId, addToast]);

  useEffect(() => {
    loadBoard();
    const poll = setInterval(loadBoard, 5000);
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(timer);
    };
  }, [loadBoard]);

  useOrgSocket(orgId, loadBoard);

  useEffect(() => {
    if (!triageModalOpen) return;
    api
      .get('/auth/patients', { params: patientSearch ? { search: patientSearch } : {} })
      .then((res) => {
        const list = res.data.data.patients;
        setPatients(list);
        if (list.length > 0 && !selectedPatientId) {
          setSelectedPatientId(list[0]._id);
        }
      })
      .catch(() => {});
  }, [triageModalOpen, patientSearch, selectedPatientId]);

  const handleCounterStatus = async (status) => {
    if (!selectedCounterId) return;
    try {
      await api.patch(`/organizations/counters/${selectedCounterId}/status`, { status });
      addToast(`Room set to ${status}`, 'success');
      loadBoard();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCallNext = async () => {
    if (!selectedCounterId) return;
    try {
      const res = await api.post('/queue/call-next', { counterId: selectedCounterId });
      addToast(`Called token ${res.data.data.entry.tokenNumber}`, 'success');
      loadBoard();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleEntryAction = async (entryId, action, extra = {}) => {
    try {
      await api.post(`/queue/${entryId}/${action}`, { counterId: selectedCounterId, ...extra });
      addToast(`Action "${action}" completed`, 'success');
      loadBoard();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCompleteVisit = async (e) => {
    e.preventDefault();
    if (!currentEntry) return;
    await handleEntryAction(currentEntry._id, 'complete', {
      doctorPrescriptionNotes: prescriptionNotes,
    });
    setPrescriptionNotes('');
    setCompleteModalOpen(false);
  };

  const handleIssueTriageToken = async (e) => {
    e.preventDefault();
    try {
      let targetPatientId = selectedPatientId;
      if (newPatientMode) {
        const pRes = await api.post('/auth/patients', {
          ...newPatient,
          age: newPatient.age ? Number(newPatient.age) : null,
        });
        targetPatientId = pRes.data.data.patient._id;
      }
      if (!targetPatientId) {
        addToast('Select or register a patient first', 'error');
        return;
      }
      const res = await api.post('/queue/join', {
        organizationId: orgId,
        serviceId: triageDeptId,
        patientId: targetPatientId,
        triagePriority,
        notes: triageNotes,
      });
      addToast(`Issued token ${res.data.data.entry.tokenNumber} (${triagePriority})`, 'success');
      setTriageModalOpen(false);
      setTriageNotes('');
      setNewPatientMode(false);
      loadBoard();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingCards />;
  if (!orgId) {
    return (
      <Card>
        <EmptyState title="No hospital assigned" description="Ask a Hospital Admin to assign you to a branch." />
      </Card>
    );
  }

  const activeCounter = board?.counters?.find((c) => c._id === selectedCounterId);
  const currentEntry = board?.entries?.find(
    (e) =>
      (e.counterId?._id || e.counterId) === selectedCounterId &&
      ['called', 'in-consultation'].includes(e.status)
  );
  const waitingList =
    board?.entries?.filter((e) => ['waiting', 're-queued'].includes(e.status)) || [];
  const skippedOrHold =
    board?.entries?.filter((e) => ['skipped', 'hold'].includes(e.status)) || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Doctor &amp; OPD Triage Console</h1>
          <p className="page-subtitle">
            Manage room status, call priority patients, record visit notes, or issue triage tokens.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setTriageModalOpen(true)}
          >
            <UserPlus size={15} /> Walk-In / Triage Desk
          </button>
          <select
            className="form-control"
            style={{ width: 'auto', minWidth: '220px' }}
            value={selectedCounterId}
            onChange={(e) => setSelectedCounterId(e.target.value)}
          >
            {board?.counters?.map((c) => (
              <option key={c._id} value={c._id}>
                {c.roomNumber || c.name} ({c.status})
              </option>
            ))}
          </select>
          {activeCounter && <Badge status={activeCounter.status} />}
        </div>
      </div>

      <div className="grid grid-2">
        <Card
          title={`Room Control — ${activeCounter?.roomNumber || activeCounter?.name || 'Select Room'}`}
          actions={
            activeCounter && (
              <div style={{ display: 'flex', gap: '0.35rem' }}>
                <button type="button" className="btn btn-success btn-sm" onClick={() => handleCounterStatus('open')}>
                  Open
                </button>
                <button type="button" className="btn btn-warning btn-sm" onClick={() => handleCounterStatus('break')}>
                  Break
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCounterStatus('closed')}>
                  Close
                </button>
              </div>
            )
          }
        >
          {currentEntry ? (
            <div style={{ padding: '1rem', background: 'var(--primary-soft)', borderRadius: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="token-display">{currentEntry.tokenNumber}</div>
                  <div style={{ fontWeight: 700 }}>
                    {currentEntry.customerId?.name}{' '}
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      ({currentEntry.customerId?.patientId || 'Patient'})
                    </span>
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    {currentEntry.serviceId?.name}
                    {currentEntry.notes ? ` · "${currentEntry.notes}"` : ''}
                  </div>
                  {currentEntry.status === 'in-consultation' && (
                    <div style={{ marginTop: '0.35rem', fontWeight: 700, color: 'var(--primary)' }}>
                      Consultation Timer: {formatElapsed(currentEntry.startedAt)}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-end' }}>
                  <Badge status={currentEntry.status} />
                  <Badge status={currentEntry.triagePriority} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                {currentEntry.status === 'called' && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleEntryAction(currentEntry._id, 'start')}
                  >
                    Start Consultation
                  </button>
                )}
                {['called', 'in-consultation'].includes(currentEntry.status) && (
                  <button
                    type="button"
                    className="btn btn-success"
                    onClick={() => setCompleteModalOpen(true)}
                  >
                    Complete Visit
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-warning"
                  onClick={() => handleEntryAction(currentEntry._id, 'hold')}
                >
                  Hold
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => handleEntryAction(currentEntry._id, 'skip')}
                >
                  Skip Patient
                </button>
              </div>
            </div>
          ) : (
            <EmptyState
              title="Room is ready"
              description={`${waitingList.length} patient(s) waiting in queue.`}
              action={
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCallNext}
                  disabled={!selectedCounterId || waitingList.length === 0}
                >
                  Call Next Patient
                </button>
              }
            />
          )}
        </Card>

        <Card title={`Active OPD Queue (${waitingList.length})`}>
          {waitingList.length === 0 ? (
            <EmptyState title="No patients waiting" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Token</th>
                    <th>Patient</th>
                    <th>Dept</th>
                    <th>Triage</th>
                  </tr>
                </thead>
                <tbody>
                  {waitingList.map((entry) => (
                    <tr key={entry._id}>
                      <td style={{ fontWeight: 700 }}>{entry.tokenNumber}</td>
                      <td>
                        <div>{entry.customerId?.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {entry.customerId?.patientId}
                        </div>
                      </td>
                      <td>{entry.serviceId?.code}</td>
                      <td>
                        <Badge status={entry.triagePriority} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {skippedOrHold.length > 0 && (
            <div style={{ marginTop: '1.25rem' }}>
              <h3 style={{ fontSize: '0.95rem', marginBottom: '0.5rem' }}>
                Skipped / On Hold ({skippedOrHold.length})
              </h3>
              <div className="grid">
                {skippedOrHold.map((entry) => (
                  <div
                    key={entry._id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.6rem 0.85rem',
                      background: 'var(--surface-muted)',
                      borderRadius: '8px',
                    }}
                  >
                    <span>
                      <strong>{entry.tokenNumber}</strong> — {entry.customerId?.name}{' '}
                      <Badge status={entry.status} />
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleEntryAction(entry._id, 'recall')}
                    >
                      Recall to Queue
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={completeModalOpen}
        title={`Complete Consultation — ${currentEntry?.tokenNumber || ''}`}
        onClose={() => setCompleteModalOpen(false)}
      >
        <form onSubmit={handleCompleteVisit}>
          <div className="form-group">
            <label className="form-label">Prescription / Visit Summary Notes</label>
            <textarea
              className="form-control"
              rows={3}
              value={prescriptionNotes}
              onChange={(e) => setPrescriptionNotes(e.target.value)}
              placeholder="e.g. Refer to Diagnostics Lab for CBC, follow-up in 7 days..."
            />
          </div>
          <button type="submit" className="btn btn-success">
            Save &amp; Complete Visit
          </button>
        </form>
      </Modal>

      <Modal
        open={triageModalOpen}
        title="Receptionist Walk-In & Triage Desk"
        onClose={() => setTriageModalOpen(false)}
      >
        <form onSubmit={handleIssueTriageToken}>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            <button
              type="button"
              className={`btn btn-sm ${!newPatientMode ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setNewPatientMode(false)}
            >
              Existing Patient
            </button>
            <button
              type="button"
              className={`btn btn-sm ${newPatientMode ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setNewPatientMode(true)}
            >
              Register Walk-In Patient
            </button>
          </div>

          {!newPatientMode ? (
            <>
              <div className="form-group">
                <label className="form-label">Search Patient (Name, Email, or MRN)</label>
                <input
                  className="form-control"
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Search..."
                />
              </div>
              <div className="form-group">
                <label className="form-label">Select Patient</label>
                <select
                  className="form-control"
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  required
                >
                  {patients.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.patientId || p.email})
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <div className="grid grid-2">
              <div className="form-group">
                <label className="form-label">Patient Name</label>
                <input
                  className="form-control"
                  value={newPatient.name}
                  onChange={(e) => setNewPatient({ ...newPatient, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={newPatient.email}
                  onChange={(e) => setNewPatient({ ...newPatient, email: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input
                  className="form-control"
                  value={newPatient.phone}
                  onChange={(e) => setNewPatient({ ...newPatient, phone: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Age</label>
                <input
                  type="number"
                  className="form-control"
                  value={newPatient.age}
                  onChange={(e) => setNewPatient({ ...newPatient, age: e.target.value })}
                />
              </div>
            </div>
          )}

          <div className="grid grid-2">
            <div className="form-group">
              <label className="form-label">Department</label>
              <select
                className="form-control"
                value={triageDeptId}
                onChange={(e) => setTriageDeptId(e.target.value)}
                required
              >
                {board?.services?.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Triage Priority</label>
              <select
                className="form-control"
                value={triagePriority}
                onChange={(e) => setTriagePriority(e.target.value)}
              >
                <option value="walk-in">Walk-In (Standard)</option>
                <option value="priority">Priority (Senior / Pregnant / Disabled)</option>
                <option value="emergency">Emergency (Urgent Triage)</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Triage Notes</label>
            <input
              className="form-control"
              value={triageNotes}
              onChange={(e) => setTriageNotes(e.target.value)}
              placeholder="Vitals / chief complaint..."
            />
          </div>

          <button type="submit" className="btn btn-primary">
            Issue Queue Token
          </button>
        </form>
      </Modal>
    </div>
  );
}
