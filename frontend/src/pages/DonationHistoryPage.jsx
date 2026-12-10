import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useSocket } from '../context/SocketContext';

function statusBadgeClass(status) {
  if (status === 'COMPLETED') return 'badge-green';
  if (status === 'ACCEPTED_PENDING_SCREENING') return 'badge-amber';
  if (status === 'DEFERRED' || status === 'CANCELLED') return 'badge-red';
  return 'badge-teal';
}

export default function DonationHistoryPage() {
  const { socket } = useSocket() || {};
  const [donor, setDonor] = useState(null);
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadHistory() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getDonorDonations();
      setDonor(res.donor || null);
      setDonations(res.donations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('donor:verification_updated', loadHistory);
    socket.on('donor:donation_updated', loadHistory);
    return () => {
      socket.off('donor:verification_updated', loadHistory);
      socket.off('donor:donation_updated', loadHistory);
    };
  }, [socket]);

  const completedCount = donations.filter((d) => d.donation_status === 'COMPLETED').length;
  const lastDateLabel = donor?.last_donation_date
    ? new Date(donor.last_donation_date).toLocaleDateString()
    : 'Not recorded yet';

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
        <h2 style={{ margin: 0 }}>My Donation History</h2>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadHistory}>
            Refresh
          </button>
          <Link to="/donor/dashboard" className="btn btn-primary btn-sm">
            Back to Donor Dashboard
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {!loading && donor && (
        <div className="grid-3">
          <div className="card kpi-card">
            <span className="kpi-title">Donor Profile</span>
            <span className="kpi-main" style={{ color: 'var(--primary)' }}>{donor.blood_group}</span>
            <span className="muted">
              {donor.name} •{' '}
              <span className={`badge ${donor.verification_status === 'VERIFIED' ? 'badge-green' : donor.verification_status === 'REJECTED' ? 'badge-red' : 'badge-amber'}`}>
                {donor.verification_status}
              </span>
            </span>
          </div>
          <div className="card kpi-card">
            <span className="kpi-title">Last Recorded Donation</span>
            <span className="kpi-main">{lastDateLabel}</span>
            <span className="muted">From profile &amp; hospital confirmations</span>
          </div>
          <div className="card kpi-card">
            <span className="kpi-title">Platform Donations</span>
            <span className="kpi-main">{donations.length} Total</span>
            <span className="muted">Clinically completed: {completedCount}</span>
          </div>
        </div>
      )}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Hospital Blood Request Commitments &amp; Confirmations</h3>
        {loading ? (
          <p><span className="spinner" /> Loading donation history...</p>
        ) : donations.length === 0 ? (
          <div className="alert alert-info" style={{ marginBottom: 0 }}>
            <strong>No platform donation requests recorded yet.</strong>
            <div style={{ marginTop: '0.35rem' }}>
              Your history updates here automatically whenever you <strong>Accept</strong> an
              incoming blood request alert on your Donor Dashboard (creating an{' '}
              <code>ACCEPTED_PENDING_SCREENING</code> record) and when the hospital confirms it as{' '}
              <code>COMPLETED</code>. You can also record your prior{' '}
              <strong>Last Donation Date</strong> on the{' '}
              <Link to="/donor/dashboard" style={{ textDecoration: 'underline', fontWeight: 600 }}>
                Donor Dashboard
              </Link>.
            </div>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Donation ID</th>
                  <th>Request</th>
                  <th>Hospital</th>
                  <th>Blood Group</th>
                  <th>Status</th>
                  <th>Completed Date</th>
                </tr>
              </thead>
              <tbody>
                {donations.map((d) => (
                  <tr key={d.donation_id}>
                    <td>#{d.donation_id}</td>
                    <td>#{d.request_id} ({d.urgency_level})</td>
                    <td>{d.hospital_name}</td>
                    <td><span className="badge badge-red">{d.required_blood_group}</span></td>
                    <td><span className={`badge ${statusBadgeClass(d.donation_status)}`}>{d.donation_status}</span></td>
                    <td>{d.donation_date ? new Date(d.donation_date).toLocaleDateString() : 'Pending clinical confirmation'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
