import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useSocket } from '../context/SocketContext';
import ClinicalDisclaimerBanner from '../components/ClinicalDisclaimerBanner';
import LeafletMap from '../components/LeafletMap';

const STAGES = [
  { stage: 1, title: 'Stage 1: 5 km', desc: 'Immediate local search' },
  { stage: 2, title: 'Stage 2: 10 km', desc: 'Expanded city radius' },
  { stage: 3, title: 'Stage 3: 20 km', desc: 'Wide metro search' },
  { stage: 4, title: 'Stage 4: Escalated', desc: 'Blood Banks & Admins alerted' }
];

const ESCALATION_LABELS = {
  ACTIVE_5KM: 'Active (5 km)',
  EXPANDED_10KM: 'Expanded (10 km)',
  EXPANDED_20KM: 'Expanded (20 km)',
  ESCALATED_ADMIN_BLOODBANK: 'Escalated to Blood Banks & Admins',
  DONOR_RESPONDED: 'Donor Responded',
  FULFILLED: 'Fulfilled',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired'
};

export default function DonorSearchResultsPage() {
  const { requestId } = useParams();
  const { socket } = useSocket() || {};
  const [data, setData] = useState(null);
  const [network, setNetwork] = useState({ nodes: [], edges: [] });
  const [selectedDonor, setSelectedDonor] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ unitsRequired: 1, urgencyLevel: 'CRITICAL', requiredBy: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadMatches() {
    setError('');
    try {
      const [matchRes, netRes] = await Promise.all([
        api.getRequestMatches(requestId),
        api.getRoadNetwork()
      ]);
      setData(matchRes);
      setNetwork(netRes);
      if (matchRes.request) {
        const req = matchRes.request;
        let localDt = '';
        if (req.required_by) {
          const d = new Date(req.required_by);
          if (!Number.isNaN(d.getTime())) {
            localDt = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
          }
        }
        setEditForm({
          unitsRequired: req.units_required,
          urgencyLevel: req.urgency_level,
          requiredBy: localDt
        });
      }
      const ranked = matchRes.matching?.rankedDonors || [];
      if (ranked.length > 0 && !selectedDonor) {
        setSelectedDonor(ranked[0]);
      }
      setSelectedIds(ranked.slice(0, 3).map((d) => d.donorId));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    loadMatches();
  }, [requestId]);

  useEffect(() => {
    const nextAt = data?.request?.next_escalation_at;
    if (!nextAt || !data?.request?.auto_escalate || data?.request?.escalation_stage >= 4) {
      setSecondsLeft(null);
      return undefined;
    }
    const updateCountdown = () => {
      const diff = Math.max(0, Math.ceil((new Date(nextAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    updateCountdown();
    const id = setInterval(updateCountdown, 1000);
    return () => clearInterval(id);
  }, [data?.request?.next_escalation_at, data?.request?.auto_escalate, data?.request?.escalation_stage]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.emit('request:subscribe', Number(requestId));

    const handleUpdate = (payload) => {
      if (!payload?.request || Number(payload.request.request_id) === Number(requestId)) {
        loadMatches();
      }
    };
    socket.on('request:tracking_updated', handleUpdate);
    socket.on('request:donor_responded', handleUpdate);

    return () => {
      socket.emit('request:unsubscribe', Number(requestId));
      socket.off('request:tracking_updated', handleUpdate);
      socket.off('request:donor_responded', handleUpdate);
    };
  }, [socket, requestId]);

  function toggleSelection(donorId) {
    setSelectedIds((prev) =>
      prev.includes(donorId) ? prev.filter((id) => id !== donorId) : [...prev, donorId]
    );
  }

  async function handleNotify() {
    setBusyAction(true);
    setMessage('');
    setError('');
    try {
      const res = await api.notifyMatchedDonors(requestId, selectedIds);
      setMessage(res.message);
      await loadMatches();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleEscalateNow() {
    setBusyAction(true);
    setMessage('');
    setError('');
    try {
      const res = await api.escalateRequestNow(requestId);
      setMessage(res.message);
      await loadMatches();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleLifecycleStatus(newStatus) {
    setBusyAction(true);
    setMessage('');
    setError('');
    try {
      await api.updateRequestStatus(requestId, newStatus);
      setMessage(`Request #${requestId} marked ${newStatus} and notified donors alerted in real time.`);
      await loadMatches();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleSaveUpdate(e) {
    e.preventDefault();
    setBusyAction(true);
    setMessage('');
    setError('');
    try {
      const res = await api.updateRequest(requestId, {
        unitsRequired: Number(editForm.unitsRequired),
        urgencyLevel: editForm.urgencyLevel,
        requiredBy: editForm.requiredBy || null,
        reopen: ['EXPIRED', 'CANCELLED'].includes(request?.request_status)
      });
      setMessage(res.message);
      setEditing(false);
      await loadMatches();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  if (loading) {
    return (
      <div className="container">
        <div className="card"><span className="spinner" /> Loading Emergency Matching &amp; Tracking...</div>
      </div>
    );
  }

  const request = data?.request;
  const matching = data?.matching;
  const rankedDonors = matching?.rankedDonors || [];
  const trackingEvents = data?.trackingEvents || [];
  const notifications = data?.notifications || [];
  const isTerminal = ['FULFILLED', 'CANCELLED', 'EXPIRED'].includes(request?.request_status);

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
        <h2 style={{ margin: 0 }}>Emergency Request #{requestId} — Matching &amp; Live Tracking</h2>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadMatches}>Refresh</button>
          <Link to="/map" className="btn btn-outline btn-sm">Open Full Map View</Link>
        </div>
      </div>

      <ClinicalDisclaimerBanner />
      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {request && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem' }}>
                <span>{request.hospital_name}</span>
                <span className="badge badge-red">{request.required_blood_group}</span>
                <span className="badge badge-amber">{request.urgency_level}</span>
                <span className="badge badge-teal">
                  {ESCALATION_LABELS[request.escalation_status] || request.escalation_status}
                </span>
              </h3>
              <div className="muted" style={{ marginTop: '0.25rem' }}>
                Units: {request.units_required} • Current Search Radius: <strong>{request.current_radius_km} km</strong> • Request Status: <strong>{request.request_status}</strong>
                {secondsLeft !== null && !isTerminal && (
                  <> • Next Auto-Escalation: <strong>{secondsLeft}s</strong></>
                )}
                {request.required_by && <> • Required By: {new Date(request.required_by).toLocaleString()}</>}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {request.request_status !== 'FULFILLED' && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing((v) => !v)}>
                  {editing ? 'Close Edit' : isTerminal ? 'Edit & Reopen Request' : 'Edit Request'}
                </button>
              )}
              {!isTerminal && (
                <>
                  {request.escalation_stage < 4 && (
                    <button type="button" className="btn btn-outline btn-sm" disabled={busyAction} onClick={handleEscalateNow}>
                      Expand / Escalate Now
                    </button>
                  )}
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busyAction} onClick={() => handleLifecycleStatus('FULFILLED')}>
                    Mark Fulfilled
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" disabled={busyAction} onClick={() => handleLifecycleStatus('CANCELLED')}>
                    Cancel Request
                  </button>
                </>
              )}
            </div>
          </div>

          {editing && (
            <form onSubmit={handleSaveUpdate} style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
              <div className="grid-3">
                <div className="form-group">
                  <label>Units Required</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    className="form-control"
                    required
                    value={editForm.unitsRequired}
                    onChange={(e) => setEditForm({ ...editForm, unitsRequired: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Emergency Priority</label>
                  <select
                    className="form-control"
                    value={editForm.urgencyLevel}
                    onChange={(e) => setEditForm({ ...editForm, urgencyLevel: e.target.value })}
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>New Required Date &amp; Time (or clear)</label>
                  <input
                    type="datetime-local"
                    min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                    className="form-control"
                    value={editForm.requiredBy}
                    onChange={(e) => setEditForm({ ...editForm, requiredBy: e.target.value })}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={busyAction}>
                  {isTerminal ? 'Save & Reopen Request' : 'Save Request Changes'}
                </button>
                {editForm.requiredBy && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setEditForm({ ...editForm, requiredBy: '' })}
                  >
                    Clear Deadline
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="escalation-stepper">
            {STAGES.map((s) => {
              const current = Number(request.escalation_stage || 1);
              const cls = current === s.stage ? 'active' : current > s.stage ? 'done' : '';
              return (
                <div key={s.stage} className={`escalation-step ${cls}`}>
                  <strong>{s.title}</strong>
                  <div className="muted" style={{ fontSize: '0.82rem' }}>{s.desc}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {matching && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <div>
              <h3 style={{ margin: 0 }}>
                Smart Ranked Donors ({rankedDonors.length} within {matching.searchRadiusKm ? `${matching.searchRadiusKm} km` : 'All Radii'})
              </h3>
              <div className="muted">
                Compatible groups: {(matching.compatibleDonorGroups || []).join(', ')} • Notified so far: {notifications.length}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busyAction || selectedIds.length === 0 || isTerminal}
              onClick={handleNotify}
            >
              {busyAction ? 'Sending...' : `Notify Selected (${selectedIds.length})`}
            </button>
          </div>

          {rankedDonors.length === 0 ? (
            <p className="muted">
              No unnotified compatible donors found within {request?.current_radius_km} km. Automatic escalation
              will expand the search radius or alert Blood Banks &amp; Admins.
            </p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Select</th>
                    <th>Rank</th>
                    <th>Candidate</th>
                    <th>Blood</th>
                    <th>Distance &amp; Route</th>
                    <th>Availability &amp; Eligibility</th>
                    <th>Verified Donations</th>
                    <th>Score</th>
                    <th>Map</th>
                  </tr>
                </thead>
                <tbody>
                  {rankedDonors.map((d) => (
                    <tr key={d.donorId}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(d.donorId)}
                          onChange={() => toggleSelection(d.donorId)}
                        />
                      </td>
                      <td><strong>#{d.rank}</strong></td>
                      <td>{d.displayName}</td>
                      <td><span className="badge badge-red">{d.bloodGroup}</span></td>
                      <td>
                        <div>
                          <strong>{d.routeDistanceKm} km</strong>{' '}
                          <span className="badge badge-teal">
                            {d.routingMethod === 'DIJKSTRA_ROAD_NETWORK' ? 'Road Route' : 'Direct Distance'}
                          </span>
                        </div>
                        <div className="muted" style={{ fontSize: '0.8rem', marginTop: '0.2rem' }}>
                          {d.routePath && d.routePath.length > 0 ? d.routePath.join(' → ') : `Straight-line: ${d.straightLineDistanceKm} km`}
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-green">{d.availabilityStatus}</span>{' '}
                        {d.eligibilityConfirmed && <span className="badge badge-teal">Eligible</span>}
                      </td>
                      <td>{d.completedDonationsCount} completed</td>
                      <td>{d.matchScore}</td>
                      <td>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedDonor(d)}>
                          Route
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Escalation &amp; Request Tracking</h3>
          {notifications.length > 0 && (
            <div style={{ marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
              <strong style={{ fontSize: '0.88rem' }}>Notified Candidates ({notifications.length})</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.45rem' }}>
                {notifications.map((n) => (
                  <span
                    key={n.notification_id}
                    className={`badge ${
                      n.notification_status === 'ACCEPTED'
                        ? 'badge-green'
                        : n.notification_status === 'REJECTED' || n.notification_status === 'EXPIRED'
                        ? 'badge-red'
                        : 'badge-amber'
                    }`}
                  >
                    Donor #{n.donor_id} ({n.blood_group}): {n.notification_status}
                  </span>
                ))}
              </div>
            </div>
          )}
          {trackingEvents.length === 0 ? (
            <p className="muted">No tracking events logged yet.</p>
          ) : (
            <div className="timeline">
              {trackingEvents.map((ev) => (
                <div key={ev.event_id} className="timeline-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <strong>Stage {ev.stage} ({ev.radius_km} km)</strong>
                    <span className="muted" style={{ fontSize: '0.8rem' }}>
                      {new Date(ev.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="muted">{ev.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {request && (
          <div className="card">
            <h3 style={{ marginTop: 0 }}>
              Hospital Location &amp; Route Map {selectedDonor ? `— ${selectedDonor.displayName}` : ''}
            </h3>
            <LeafletMap
              height={340}
              hospitals={[
                {
                  hospital_id: request.hospital_id || 0,
                  hospital_name: request.hospital_name,
                  address: request.hospital_address,
                  contact_number: request.hospital_contact,
                  latitude: request.hospital_latitude,
                  longitude: request.hospital_longitude
                }
              ]}
              roadNodes={network.nodes || []}
              roadEdges={network.edges || []}
              radiusCircle={{
                lat: Number(request.hospital_latitude),
                lng: Number(request.hospital_longitude),
                radiusKm: Number(request.current_radius_km || 5),
                color: '#dc2626'
              }}
              highlightedRoute={selectedDonor?.routeCoordinates || []}
            />
          </div>
        )}
      </div>
    </div>
  );
}
