import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, PhoneCall, Search } from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { Badge, Card, EmptyState, LoadingCards } from '../../components/ui/Primitives';

export default function OrgDirectoryPage() {
  const [orgs, setOrgs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get('/organizations', { params: search ? { search } : {} })
      .then((res) => {
        if (active) setOrgs(res.data.data.organizations);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Hospitals & OPD Branches</h1>
          <p className="page-subtitle">
            View live lobby queue boards or book an outpatient consultation.
          </p>
        </div>
        <div style={{ position: 'relative', minWidth: '260px' }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }}
          />
          <input
            className="form-control"
            style={{ paddingLeft: '2.2rem' }}
            placeholder="Search hospital or branch code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <LoadingCards />
      ) : error ? (
        <Card>
          <p style={{ color: 'var(--danger)' }}>{error}</p>
        </Card>
      ) : orgs.length === 0 ? (
        <Card>
          <EmptyState title="No hospitals found" description="Try adjusting your search query." />
        </Card>
      ) : (
        <div className="grid grid-2">
          {orgs.map((org) => (
            <Card
              key={org._id}
              title={org.name}
              actions={<Badge variant="primary">{org.branchCode || org.joinCode}</Badge>}
            >
              <p style={{ margin: '0 0 0.75rem', color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                {org.description || 'Outpatient & diagnostic queue services available.'}
              </p>
              {org.address && (
                <p
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.85rem',
                    color: 'var(--text-muted)',
                    margin: '0 0 0.35rem',
                  }}
                >
                  <MapPin size={14} /> {org.address}
                </p>
              )}
              {org.emergencyHelpline && (
                <p
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.85rem',
                    color: 'var(--danger)',
                    fontWeight: 600,
                    margin: '0 0 1rem',
                  }}
                >
                  <PhoneCall size={14} /> Emergency Helpline: {org.emergencyHelpline}
                </p>
              )}
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <Link to={`/board/${org.slug}`} className="btn btn-secondary btn-sm">
                  Lobby Command Board
                </Link>
                <Link to={`/customer/book?org=${org._id}`} className="btn btn-primary btn-sm">
                  Book OPD Appointment
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
