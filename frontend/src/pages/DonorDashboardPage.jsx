import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import ClinicalDisclaimerBanner from '../components/ClinicalDisclaimerBanner';
import LeafletMap from '../components/LeafletMap';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const CAN_DONATE_TO = {
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+']
};

const AREA_PRESETS = [
  { label: 'MG Road', lat: 12.9756, lng: 77.6066 },
  { label: 'Koramangala', lat: 12.9352, lng: 77.6245 },
  { label: 'Domlur', lat: 12.9611, lng: 77.6387 },
  { label: 'Indiranagar', lat: 12.9784, lng: 77.6408 }
];

function computeEligibilityInfo(lastDonationDate) {
  if (!lastDonationDate) {
    return { eligibleNow: true, label: 'Eligible Now', detail: 'No recent donation recorded' };
  }
  const dateStr = String(lastDonationDate).slice(0, 10);
  const last = new Date(`${dateStr}T00:00:00`);
  const today = new Date();
  const diffDays = Math.floor((today - last) / (1000 * 60 * 60 * 24));
  if (diffDays >= 56) {
    return { eligibleNow: true, label: 'Eligible Now', detail: `${diffDays} days since last donation (≥ 56d)` };
  }
  const remaining = Math.max(1, 56 - diffDays);
  return { eligibleNow: false, label: `${remaining}d Remaining`, detail: `Preliminary 56-day interval (${diffDays}d elapsed)` };
}

function haversineKmClient(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return (6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2);
}

export default function DonorDashboardPage() {
  const { user, updateUser } = useAuth();
  const { socket, connected } = useSocket() || {};
  const [profile, setProfile] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [network, setNetwork] = useState({ nodes: [], edges: [] });
  const [routePreview, setRoutePreview] = useState(null);
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    bloodGroup: 'O+',
    latitude: '12.9756',
    longitude: '77.6066',
    availabilityStatus: 'AVAILABLE',
    lastDonationDate: ''
  });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [profRes, notifRes, hospRes, netRes] = await Promise.all([
        api.getDonorProfile().catch(() => ({ donor: null })),
        api.getDonorNotifications(),
        api.listHospitals().catch(() => ({ hospitals: [] })),
        api.getRoadNetwork().catch(() => ({ nodes: [], edges: [] }))
      ]);
      if (profRes.donor) {
        setProfile(profRes.donor);
        setForm({
          name: profRes.donor.name || user?.name || '',
          phone: profRes.donor.phone || user?.phone || '',
          bloodGroup: profRes.donor.blood_group,
          latitude: String(profRes.donor.latitude),
          longitude: String(profRes.donor.longitude),
          availabilityStatus: profRes.donor.availability_status,
          lastDonationDate: profRes.donor.last_donation_date
            ? String(profRes.donor.last_donation_date).slice(0, 10)
            : ''
        });
      }
      setNotifications(notifRes.notifications || []);
      setHospitals(hospRes.hospitals || []);
      setNetwork(netRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => loadData();
    socket.on('emergency:new_match', refresh);
    socket.on('emergency:response_required', refresh);
    socket.on('request:fulfilled', refresh);
    socket.on('request:cancelled', refresh);
    socket.on('request:expired', refresh);
    socket.on('donor:verification_updated', refresh);
    socket.on('donor:donation_updated', refresh);
    return () => {
      socket.off('emergency:new_match', refresh);
      socket.off('emergency:response_required', refresh);
      socket.off('request:fulfilled', refresh);
      socket.off('request:cancelled', refresh);
      socket.off('request:expired', refresh);
      socket.off('donor:verification_updated', refresh);
      socket.off('donor:donation_updated', refresh);
    };
  }, [socket]);

  function detectGps() {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6)
        }));
        setMessage('GPS coordinates captured. Click "Save Donor Profile" to persist.');
      },
      () => setError('Unable to capture browser GPS; click directly on the map instead.')
    );
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await api.saveDonorProfile(form);
      setProfile(res.donor);
      if (res.user) {
        updateUser(res.user);
      }
      setMessage('Donor personal details, availability, and location saved.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAvailabilityToggle(newStatus) {
    setMessage('');
    setError('');
    try {
      const res = await api.updateAvailability(newStatus);
      setProfile(res.donor);
      setForm((prev) => ({ ...prev, availabilityStatus: res.donor.availability_status }));
      setMessage(`Availability set to ${newStatus}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRespond(notificationId, decision) {
    setMessage('');
    setError('');
    try {
      const res = await api.respondNotification(notificationId, decision);
      setMessage(res.message);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handlePreviewRoute(notification) {
    setError('');
    try {
      const res = await api.computeRoute({
        sourceLatitude: Number(form.latitude),
        sourceLongitude: Number(form.longitude),
        targetLatitude: Number(notification.hospital_latitude),
        targetLongitude: Number(notification.hospital_longitude)
      });
      setRoutePreview({
        hospitalName: notification.hospital_name,
        ...res.route
      });
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return (
      <div className="container">
        <div className="card"><span className="spinner" /> Loading Donor Dashboard...</div>
      </div>
    );
  }

  const activeBloodGroup = profile?.blood_group || form.bloodGroup;
  const recipientGroups = CAN_DONATE_TO[activeBloodGroup] || [];
  const eligibility = computeEligibilityInfo(profile?.last_donation_date || form.lastDonationDate);

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0 }}>Donor Dashboard</h2>
          <span className="status-pill">
            <span className={`status-dot ${connected ? 'ok' : ''}`} />
            Real-Time Alerts: {connected ? 'Connected' : 'Connecting'}
          </span>
        </div>
        <Link to="/donations/history" className="btn btn-outline">View Donation History</Link>
      </div>

      <ClinicalDisclaimerBanner />
      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {profile && profile.verification_status === 'PENDING' && (
        <div className="alert alert-info">
          <strong>Pending Admin Verification:</strong> Your donor profile is saved and waiting for
          admin verification before appearing in emergency donor searches.
        </div>
      )}

      <div className="grid-3">
        <div className="card kpi-card">
          <span className="kpi-title">My Blood Group</span>
          <span className="kpi-main" style={{ color: 'var(--primary)' }}>{activeBloodGroup}</span>
          <span className="muted">Can help (preliminary): {recipientGroups.join(', ')}</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-title">56-Day Eligibility</span>
          <span className="kpi-main" style={{ color: eligibility.eligibleNow ? 'var(--success)' : 'var(--warning)' }}>
            {eligibility.label}
          </span>
          <span className="muted">{eligibility.detail}</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-title">Status & Alerts</span>
          <span className="kpi-main">{profile?.verification_status || 'UNSAVED'}</span>
          <span className="muted">
            Availability: <strong>{profile?.availability_status || form.availabilityStatus}</strong> • Alerts: {notifications.length}
          </span>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Profile, Availability & Interactive Location</h3>
          {profile && (
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleAvailabilityToggle('AVAILABLE')}>
                Mark Available
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => handleAvailabilityToggle('UNAVAILABLE')}>
                Mark Unavailable
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={detectGps}>
                Use My GPS
              </button>
            </div>
          )}

          <form onSubmit={handleSaveProfile}>
            <div className="grid-2">
              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  minLength={2}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Phone Number</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  minLength={7}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label>Email (Account ID)</label>
                <input
                  type="email"
                  className="form-control"
                  disabled
                  value={profile?.email || user?.email || ''}
                />
              </div>
              <div className="form-group">
                <label>Availability Status</label>
                <select
                  className="form-control"
                  value={form.availabilityStatus}
                  onChange={(e) => setForm({ ...form, availabilityStatus: e.target.value })}
                >
                  <option value="AVAILABLE">AVAILABLE</option>
                  <option value="UNAVAILABLE">UNAVAILABLE</option>
                  <option value="COOLDOWN">COOLDOWN</option>
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label>Blood Group</label>
                <select className="form-control" value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}>
                  {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Last Donation Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={form.lastDonationDate}
                  onChange={(e) => setForm({ ...form, lastDonationDate: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Click Map to Update Your Location (or pick a hub)</label>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                {AREA_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setForm({ ...form, latitude: String(preset.lat), longitude: String(preset.lng) })}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <LeafletMap
                height={230}
                hospitals={hospitals}
                roadNodes={network.nodes || []}
                roadEdges={network.edges || []}
                selectedPoint={[Number(form.latitude), Number(form.longitude)]}
                radiusCircle={{
                  lat: Number(form.latitude),
                  lng: Number(form.longitude),
                  radiusKm: 5,
                  color: '#0f766e'
                }}
                highlightedRoute={routePreview?.pathCoordinates || []}
                onPickLocation={(lat, lng) => setForm((prev) => ({
                  ...prev,
                  latitude: String(lat),
                  longitude: String(lng)
                }))}
              />
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label>Latitude</label>
                <input
                  type="number"
                  step="0.000001"
                  className="form-control"
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Longitude</label>
                <input
                  type="number"
                  step="0.000001"
                  className="form-control"
                  value={form.longitude}
                  onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary">Save Donor Profile</button>
          </form>
        </div>

        <div className="card">
          <h3>Incoming Emergency Blood Requests</h3>
          {routePreview && (
            <div className="alert alert-info">
              <strong>Route to {routePreview.hospitalName}:</strong> {routePreview.totalDistanceKm} km ({routePreview.routingMethod})
              {routePreview.pathNodeNames?.length > 0 && (
                <div>Path: {routePreview.pathNodeNames.join(' → ')}</div>
              )}
            </div>
          )}

          {notifications.length === 0 ? (
            <p className="muted">
              No blood request alerts received yet. Once an Admin verifies your donor profile and a
              hospital sends a matching request, alerts will appear here.
            </p>
          ) : (
            notifications.map((n) => (
              <div key={n.notification_id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.85rem', marginBottom: '0.85rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{n.hospital_name} ({n.required_blood_group})</strong>
                  <span className="badge badge-red">{n.urgency_level}</span>
                </div>
                <p className="muted" style={{ margin: '0.25rem 0' }}>
                  {n.hospital_address} • Units: {n.units_required} • Status: <strong>{n.notification_status}</strong>
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handlePreviewRoute(n)}>
                    Preview Dijkstra Route
                  </button>
                  {n.notification_status === 'SENT' && (
                    <>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleRespond(n.notification_id, 'ACCEPTED')}>
                        Accept Request
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleRespond(n.notification_id, 'REJECTED')}>
                        Decline
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}

          {hospitals.length > 0 && (
            <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
              <h4 style={{ margin: '0 0 0.5rem' }}>Nearby Partner Hospitals (from your pin)</h4>
              {hospitals.map((h) => {
                const distKm = haversineKmClient(
                  Number(form.latitude),
                  Number(form.longitude),
                  Number(h.latitude),
                  Number(h.longitude)
                );
                return (
                  <div key={h.hospital_id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.35rem 0', fontSize: '0.86rem' }}>
                    <span>{h.hospital_name}</span>
                    <span className="badge badge-teal">{distKm} km away</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
