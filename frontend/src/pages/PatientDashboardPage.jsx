import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useSocket } from '../context/SocketContext';
import ClinicalDisclaimerBanner from '../components/ClinicalDisclaimerBanner';

export default function PatientDashboardPage() {
  const { socket } = useSocket() || {};
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadRequests() {
    try {
      const res = await api.listRequests();
      setRequests(res.requests || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('request:tracking_updated', loadRequests);
    socket.on('request:donor_responded', loadRequests);
    return () => {
      socket.off('request:tracking_updated', loadRequests);
      socket.off('request:donor_responded', loadRequests);
    };
  }, [socket]);

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h2>Patient Dashboard</h2>
        <Link to="/requests/new" className="btn btn-primary">+ Submit Blood Request</Link>
      </div>

      <ClinicalDisclaimerBanner />
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <h3>My Blood Requests &amp; Escalation Tracking</h3>
        {loading ? (
          <p><span className="spinner" /> Loading requests...</p>
        ) : requests.length === 0 ? (
          <p className="muted">You have not submitted any blood requests yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Hospital</th>
                  <th>Blood Group</th>
                  <th>Units</th>
                  <th>Urgency</th>
                  <th>Radius / Stage</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.request_id}>
                    <td>#{r.request_id}</td>
                    <td>{r.hospital_name}</td>
                    <td><span className="badge badge-red">{r.required_blood_group}</span></td>
                    <td>{r.units_required}</td>
                    <td><span className="badge badge-amber">{r.urgency_level}</span></td>
                    <td>
                      <span className="badge badge-teal">
                        {r.current_radius_km || 5} km ({r.escalation_status || 'ACTIVE_5KM'})
                      </span>
                    </td>
                    <td>{r.request_status}</td>
                    <td>
                      <Link to={`/requests/${r.request_id}/matches`} className="btn btn-outline btn-sm">
                        Track &amp; View Matches
                      </Link>
                    </td>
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
