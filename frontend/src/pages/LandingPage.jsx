import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ClinicalDisclaimerBanner from '../components/ClinicalDisclaimerBanner';
import LeafletMap from '../components/LeafletMap';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

const BLOOD_GROUPS = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];

const COMPATIBILITY_MATRIX = {
  'O-': { receiveFrom: ['O-'], donateTo: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'] },
  'O+': { receiveFrom: ['O-', 'O+'], donateTo: ['O+', 'A+', 'B+', 'AB+'] },
  'A-': { receiveFrom: ['O-', 'A-'], donateTo: ['A-', 'A+', 'AB-', 'AB+'] },
  'A+': { receiveFrom: ['O-', 'O+', 'A-', 'A+'], donateTo: ['A+', 'AB+'] },
  'B-': { receiveFrom: ['O-', 'B-'], donateTo: ['B-', 'B+', 'AB-', 'AB+'] },
  'B+': { receiveFrom: ['O-', 'O+', 'B-', 'B+'], donateTo: ['B+', 'AB+'] },
  'AB-': { receiveFrom: ['O-', 'A-', 'B-', 'AB-'], donateTo: ['AB-', 'AB+'] },
  'AB+': { receiveFrom: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'], donateTo: ['AB+'] }
};

function defaultTabForRole(role) {
  if (role === 'ADMIN') return 'ADMIN';
  if (role === 'DONOR') return 'DONOR';
  if (role === 'PATIENT' || role === 'HOSPITAL') return 'PATIENT_HOSPITAL';
  return 'DONOR';
}

export default function LandingPage() {
  const { user } = useAuth();
  const [activePortal, setActivePortal] = useState(() => defaultTabForRole(user?.role));
  const [hospitals, setHospitals] = useState([]);
  const [network, setNetwork] = useState({ nodes: [], edges: [] });
  const [selectedGroup, setSelectedGroup] = useState('A+');

  const [donorSummary, setDonorSummary] = useState(null);
  const [recentRequests, setRecentRequests] = useState([]);
  const [adminSummary, setAdminSummary] = useState(null);

  useEffect(() => {
    setActivePortal(defaultTabForRole(user?.role));
  }, [user?.role]);

  useEffect(() => {
    api.listHospitals().then((res) => setHospitals(res.hospitals || [])).catch(() => {});
    api.getRoadNetwork().then(setNetwork).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) {
      setDonorSummary(null);
      setRecentRequests([]);
      setAdminSummary(null);
      return;
    }
    if (user.role === 'DONOR') {
      Promise.all([
        api.getDonorProfile().catch(() => ({ donor: null })),
        api.getDonorNotifications().catch(() => ({ notifications: [] }))
      ]).then(([profRes, notifRes]) => {
        setDonorSummary({
          donor: profRes.donor,
          alertCount: (notifRes.notifications || []).length
        });
        if (profRes.donor?.blood_group) {
          setSelectedGroup(profRes.donor.blood_group);
        }
      });
    } else if (user.role === 'PATIENT' || user.role === 'HOSPITAL') {
      api.listRequests()
        .then((res) => setRecentRequests((res.requests || []).slice(0, 4)))
        .catch(() => {});
    } else if (user.role === 'ADMIN') {
      Promise.all([
        api.getAdminUsers().catch(() => ({ users: [] })),
        api.getAdminDonors().catch(() => ({ donors: [] })),
        api.listRequests().catch(() => ({ requests: [] }))
      ]).then(([uRes, dRes, rRes]) => {
        const donorsList = dRes.donors || [];
        setAdminSummary({
          totalUsers: (uRes.users || []).length,
          totalDonors: donorsList.length,
          pendingDonors: donorsList.filter((d) => d.verification_status === 'PENDING').length,
          activeRequests: (rRes.requests || []).filter(
            (r) => !['FULFILLED', 'CANCELLED', 'EXPIRED'].includes(r.request_status)
          ).length
        });
      });
    }
  }, [user]);

  const compat = COMPATIBILITY_MATRIX[selectedGroup];

  return (
    <div className="container">
      <div className="role-tabs" role="tablist" aria-label="Role Homepages">
        <button
          type="button"
          role="tab"
          aria-selected={activePortal === 'DONOR'}
          className={`role-tab ${activePortal === 'DONOR' ? 'active' : ''}`}
          onClick={() => setActivePortal('DONOR')}
        >
          For Donors
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activePortal === 'PATIENT_HOSPITAL'}
          className={`role-tab ${activePortal === 'PATIENT_HOSPITAL' ? 'active' : ''}`}
          onClick={() => setActivePortal('PATIENT_HOSPITAL')}
        >
          For Patient &amp; Hospital
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activePortal === 'ADMIN'}
          className={`role-tab ${activePortal === 'ADMIN' ? 'active' : ''}`}
          onClick={() => setActivePortal('ADMIN')}
        >
          For Admin
        </button>
      </div>

      {/* 1. DONOR HOMEPAGE */}
      {activePortal === 'DONOR' && (
        <>
          <section className="hero">
            <div className="hero-split">
              <div>
                <span className="badge badge-red">Donor Portal</span>
                <h1 style={{ marginTop: '0.6rem' }}>Save Lives Near You</h1>
                <p>
                  Keep your blood group, availability, and location updated to receive instant
                  emergency blood request alerts from nearby hospitals.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                  {user?.role === 'DONOR' ? (
                    <>
                      <Link to="/donor/dashboard" className="btn btn-primary">Open Donor Dashboard</Link>
                      <Link to="/donations/history" className="btn btn-outline">Donation History</Link>
                    </>
                  ) : (
                    <>
                      <Link to="/register" className="btn btn-primary">Register as Donor</Link>
                      <Link to="/login" className="btn btn-outline">Sign In</Link>
                    </>
                  )}
                  <Link to="/map" className="btn btn-secondary">Hospital Map</Link>
                </div>
              </div>

              <div className="hero-panel">
                <strong>Blood Compatibility Checker</strong>
                <div className="blood-pill-grid">
                  {BLOOD_GROUPS.map((bg) => (
                    <button
                      key={bg}
                      type="button"
                      className={`blood-pill ${selectedGroup === bg ? 'active' : ''}`}
                      onClick={() => setSelectedGroup(bg)}
                    >
                      {bg}
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: '0.88rem', display: 'grid', gap: '0.35rem' }}>
                  <div>
                    <strong>Donate to:</strong>{' '}
                    <span style={{ color: 'var(--secondary)', fontWeight: 700 }}>{compat.donateTo.join(', ')}</span>
                  </div>
                  <div>
                    <strong>Receive from:</strong>{' '}
                    <span style={{ color: 'var(--primary)', fontWeight: 700 }}>{compat.receiveFrom.join(', ')}</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {user?.role === 'DONOR' && donorSummary?.donor && (
            <div className="grid-3">
              <div className="card kpi-card">
                <span className="kpi-title">Blood Group</span>
                <span className="kpi-main" style={{ color: 'var(--primary)' }}>{donorSummary.donor.blood_group}</span>
                <span className="muted">Status: {donorSummary.donor.availability_status}</span>
              </div>
              <div className="card kpi-card">
                <span className="kpi-title">Verification</span>
                <span className="kpi-main">{donorSummary.donor.verification_status}</span>
              </div>
              <div className="card kpi-card">
                <span className="kpi-title">Active Alerts</span>
                <span className="kpi-main">{donorSummary.alertCount}</span>
                <Link to="/donor/dashboard" className="muted" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                  View Alerts →
                </Link>
              </div>
            </div>
          )}
        </>
      )}

      {/* 2. PATIENT & HOSPITAL HOMEPAGE */}
      {activePortal === 'PATIENT_HOSPITAL' && (
        <>
          <section className="hero">
            <div className="hero-split">
              <div>
                <span className="badge badge-red">Patient &amp; Hospital Portal</span>
                <h1 style={{ marginTop: '0.6rem' }}>Find Compatible Donors Fast</h1>
                <p>
                  Submit emergency blood requests with hospital location, units, priority, and
                  required time, and track matching donors in real time.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                  {user && ['PATIENT', 'HOSPITAL', 'ADMIN'].includes(user.role) ? (
                    <>
                      <Link to="/requests/new" className="btn btn-primary">+ Request Blood</Link>
                      <Link
                        to={user.role === 'HOSPITAL' ? '/hospital/dashboard' : '/patient/dashboard'}
                        className="btn btn-outline"
                      >
                        {user.role === 'HOSPITAL' ? 'Hospital Dashboard' : 'My Requests'}
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link to="/register?role=PATIENT" className="btn btn-primary">Register Patient / Hospital</Link>
                      <Link to="/login" className="btn btn-outline">Sign In</Link>
                    </>
                  )}
                  <Link to="/map" className="btn btn-secondary">Hospital Map</Link>
                </div>
              </div>

              <div className="hero-panel">
                <strong>Automatic Radius Search</strong>
                <div className="escalation-stepper" style={{ gridTemplateColumns: '1fr 1fr', marginTop: '0.75rem' }}>
                  <div className="escalation-step active">
                    <strong>5 km</strong>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>Immediate local search</div>
                  </div>
                  <div className="escalation-step">
                    <strong>10 km</strong>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>Expanded radius</div>
                  </div>
                  <div className="escalation-step">
                    <strong>20 km</strong>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>City-wide outreach</div>
                  </div>
                  <div className="escalation-step">
                    <strong>Escalated</strong>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>Blood Banks &amp; Admins</div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {recentRequests.length > 0 && (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Recent Blood Requests</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Hospital</th>
                      <th>Blood</th>
                      <th>Radius</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentRequests.map((r) => (
                      <tr key={r.request_id}>
                        <td>#{r.request_id}</td>
                        <td>{r.hospital_name}</td>
                        <td><span className="badge badge-red">{r.required_blood_group}</span></td>
                        <td><span className="badge badge-teal">{r.current_radius_km || 5} km</span></td>
                        <td>{r.request_status}</td>
                        <td>
                          <Link to={`/requests/${r.request_id}/matches`} className="btn btn-outline btn-sm">
                            Track &amp; Matches
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* 3. ADMIN HOMEPAGE */}
      {activePortal === 'ADMIN' && (
        <>
          <section className="hero">
            <div>
              <span className="badge badge-red">Admin Portal</span>
              <h1 style={{ marginTop: '0.6rem' }}>Verify Donors &amp; Monitor Requests</h1>
              <p>
                Approve donor profiles, manage registered hospitals, monitor escalated emergency
                requests, and review blood-group supply across the network.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                {user?.role === 'ADMIN' ? (
                  <>
                    <Link to="/admin/dashboard" className="btn btn-primary">Open Admin Dashboard</Link>
                    <Link to="/requests/new" className="btn btn-outline">+ New Blood Request</Link>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="btn btn-primary">Sign In as Admin</Link>
                    <Link to="/register?role=ADMIN" className="btn btn-outline">Register Admin</Link>
                  </>
                )}
                <Link to="/map" className="btn btn-secondary">Hospital Map</Link>
              </div>
            </div>
          </section>

          {user?.role === 'ADMIN' && adminSummary && (
            <div className="grid-3">
              <div className="card kpi-card">
                <span className="kpi-title">Pending Verifications</span>
                <span className="kpi-main" style={{ color: 'var(--warning)' }}>{adminSummary.pendingDonors}</span>
                <Link to="/admin/dashboard" className="muted" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                  Verify Donors →
                </Link>
              </div>
              <div className="card kpi-card">
                <span className="kpi-title">Active Requests</span>
                <span className="kpi-main" style={{ color: 'var(--primary)' }}>{adminSummary.activeRequests}</span>
                <span className="muted">Users: {adminSummary.totalUsers}</span>
              </div>
              <div className="card kpi-card">
                <span className="kpi-title">Registered Donors</span>
                <span className="kpi-main">{adminSummary.totalDonors}</span>
                <span className="muted">Hospitals: {hospitals.length}</span>
              </div>
            </div>
          )}
        </>
      )}

      <ClinicalDisclaimerBanner />

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h3 style={{ margin: 0 }}>Connected Hospitals ({hospitals.length})</h3>
            <Link to="/map" className="btn btn-outline btn-sm">Full Map</Link>
          </div>
          {hospitals.length === 0 ? (
            <p className="muted">No hospitals available right now.</p>
          ) : (
            hospitals.map((h) => (
              <div key={h.hospital_id} style={{ borderBottom: '1px solid var(--border)', padding: '0.6rem 0' }}>
                <strong>{h.hospital_name}</strong>
                <div className="muted">{h.address}</div>
                <div className="muted" style={{ fontSize: '0.84rem' }}>{h.contact_number}</div>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Hospital &amp; Road Network</h3>
          <LeafletMap
            height={280}
            hospitals={hospitals}
            roadNodes={network.nodes || []}
            roadEdges={network.edges || []}
          />
        </div>
      </div>

      <footer className="site-footer">
        <span>Smart Blood Donor Finder</span>
        <span>Emergency Blood Matching &amp; Real-Time Escalation</span>
      </footer>
    </div>
  );
}
