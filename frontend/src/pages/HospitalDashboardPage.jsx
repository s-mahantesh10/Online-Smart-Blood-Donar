import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useSocket } from '../context/SocketContext';
import ClinicalDisclaimerBanner from '../components/ClinicalDisclaimerBanner';

export default function HospitalDashboardPage() {
  const { socket } = useSocket() || {};
  const [requests, setRequests] = useState([]);
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadAll() {
    setLoading(true);
    try {
      const [reqRes, donRes] = await Promise.all([
        api.listRequests(),
        api.listHospitalDonations()
      ]);
      setRequests(reqRes.requests || []);
      setDonations(donRes.donations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('emergency:admin_bloodbank_alert', loadAll);
    socket.on('request:donor_responded', loadAll);
    socket.on('request:tracking_updated', loadAll);
    return () => {
      socket.off('emergency:admin_bloodbank_alert', loadAll);
      socket.off('request:donor_responded', loadAll);
      socket.off('request:tracking_updated', loadAll);
    };
  }, [socket]);

  async function handleDonationVerify(donationId, status) {
    setMessage('');
    setError('');
    try {
      const res = await api.verifyDonation(donationId, status);
      setMessage(res.message);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRequestStatus(requestId, status) {
    setMessage('');
    setError('');
    try {
      await api.updateRequestStatus(requestId, status);
      setMessage(`Request #${requestId} updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h2>Hospital Blood-Bank Dashboard</h2>
        <Link to="/requests/new" className="btn btn-primary">+ New Emergency Request</Link>
      </div>

      <ClinicalDisclaimerBanner />
      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <h3>Active Hospital Blood Requests</h3>
        {loading ? (
          <p><span className="spinner" /> Loading...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Requester</th>
                  <th>Blood</th>
                  <th>Units</th>
                  <th>Urgency</th>
                  <th>Escalation</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.request_id}>
                    <td>#{r.request_id}</td>
                    <td>{r.requester_name}</td>
                    <td><span className="badge badge-red">{r.required_blood_group}</span></td>
                    <td>{r.units_required}</td>
                    <td><span className="badge badge-amber">{r.urgency_level}</span></td>
                    <td><span className="badge badge-teal">{r.current_radius_km || 5} km ({r.escalation_status || 'ACTIVE_5KM'})</span></td>
                    <td>{r.request_status}</td>
                    <td style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <Link to={`/requests/${r.request_id}/matches`} className="btn btn-outline btn-sm">
                        Track &amp; Match
                      </Link>
                      {r.request_status !== 'FULFILLED' && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleRequestStatus(r.request_id, 'FULFILLED')}>
                          Mark Fulfilled
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3>Donor Clinical Screening & Donation Confirmation</h3>
        <p className="muted">
          Accepting a request sets a donation to <code>ACCEPTED_PENDING_SCREENING</code>. Only mark
          <strong> Completed</strong> after physical blood-bank compatibility & screening checks.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Donation ID</th>
                <th>Request</th>
                <th>Donor</th>
                <th>Group</th>
                <th>Status</th>
                <th>Clinical Action</th>
              </tr>
            </thead>
            <tbody>
              {donations.map((d) => (
                <tr key={d.donation_id}>
                  <td>#{d.donation_id}</td>
                  <td>#{d.request_id} ({d.required_blood_group})</td>
                  <td>{d.donor_name}</td>
                  <td>{d.blood_group}</td>
                  <td><span className="badge badge-teal">{d.donation_status}</span></td>
                  <td style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {d.donation_status === 'ACCEPTED_PENDING_SCREENING' && (
                      <>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDonationVerify(d.donation_id, 'COMPLETED')}>
                          Confirm Completed
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDonationVerify(d.donation_id, 'DEFERRED')}>
                          Defer
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
