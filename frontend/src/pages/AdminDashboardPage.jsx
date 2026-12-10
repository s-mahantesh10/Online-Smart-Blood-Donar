import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useSocket } from '../context/SocketContext';

export default function AdminDashboardPage() {
  const { socket } = useSocket() || {};
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [donors, setDonors] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [requests, setRequests] = useState([]);
  const [donations, setDonations] = useState([]);
  const [newHosp, setNewHosp] = useState({
    hospitalName: '',
    address: '',
    latitude: '',
    longitude: '',
    contactNumber: ''
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadAdminData() {
    setError('');
    try {
      const [statsRes, usersRes, donorsRes, hospRes, reqRes, donRes] = await Promise.all([
        api.getAdminStats(),
        api.getAdminUsers(),
        api.getAdminDonors(),
        api.listHospitals(),
        api.listRequests(),
        api.getAdminDonations()
      ]);
      setStats(statsRes.stats);
      setUsers(usersRes.users || []);
      setDonors(donorsRes.donors || []);
      setHospitals(hospRes.hospitals || []);
      setRequests(reqRes.requests || []);
      setDonations(donRes.donations || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAdminData();
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('emergency:admin_bloodbank_alert', loadAdminData);
    socket.on('request:tracking_updated', loadAdminData);
    return () => {
      socket.off('emergency:admin_bloodbank_alert', loadAdminData);
      socket.off('request:tracking_updated', loadAdminData);
    };
  }, [socket]);

  async function handleVerifyDonor(donorId, verificationStatus) {
    setMessage('');
    setError('');
    try {
      await api.verifyDonor(donorId, verificationStatus);
      setMessage(`Donor #${donorId} marked ${verificationStatus}.`);
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddHospital(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await api.createHospital(newHosp);
      setMessage('Hospital added successfully.');
      setNewHosp({ hospitalName: '', address: '', latitude: '', longitude: '', contactNumber: '' });
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container">
      <h2>Admin Control Center</h2>
      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {stats && (
        <div className="grid-3">
          <div className="card">
            <div className="muted">Registered Users</div>
            <div className="stat-value">{users.length}</div>
          </div>
          <div className="card">
            <div className="muted">Registered Donors</div>
            <div className="stat-value">{donors.length}</div>
          </div>
          <div className="card">
            <div className="muted">Hospitals / Blood Banks</div>
            <div className="stat-value">{hospitals.length}</div>
          </div>
        </div>
      )}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Blood Group Donor Supply Matrix</h3>
        <div className="supply-grid">
          {['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'].map((bg) => {
            const total = donors.filter((d) => d.blood_group === bg).length;
            const ready = donors.filter(
              (d) => d.blood_group === bg && d.verification_status === 'VERIFIED' && d.availability_status === 'AVAILABLE'
            ).length;
            const pct = total > 0 ? Math.round((ready / total) * 100) : 0;
            return (
              <div key={bg} className="supply-card">
                <strong style={{ color: 'var(--primary)', fontSize: '1.1rem' }}>{bg}</strong>
                <div className="muted" style={{ fontSize: '0.8rem' }}>{ready} ready / {total} total</div>
                <div className="supply-bar-track">
                  <div className="supply-bar-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <h3>Emergency Blood Requests &amp; Escalation Monitor ({requests.length})</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Hospital</th>
                <th>Blood</th>
                <th>Urgency</th>
                <th>Escalation Stage</th>
                <th>Status</th>
                <th>Track</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.request_id}>
                  <td>#{r.request_id}</td>
                  <td>{r.hospital_name}</td>
                  <td><span className="badge badge-red">{r.required_blood_group}</span></td>
                  <td><span className="badge badge-amber">{r.urgency_level}</span></td>
                  <td><span className="badge badge-teal">{r.current_radius_km || 5} km ({r.escalation_status || 'ACTIVE_5KM'})</span></td>
                  <td>{r.request_status}</td>
                  <td>
                    <Link to={`/requests/${r.request_id}/matches`} className="btn btn-outline btn-sm">
                      Inspect
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Donor Verification Queue</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Donor ID</th>
                <th>Name</th>
                <th>Blood</th>
                <th>Availability</th>
                <th>Verification</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {donors.map((d) => (
                <tr key={d.donor_id}>
                  <td>#{d.donor_id}</td>
                  <td>{d.name} ({d.email})</td>
                  <td><span className="badge badge-red">{d.blood_group}</span></td>
                  <td>{d.availability_status}</td>
                  <td><span className={`badge ${d.verification_status === 'VERIFIED' ? 'badge-green' : 'badge-amber'}`}>{d.verification_status}</span></td>
                  <td style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleVerifyDonor(d.donor_id, 'VERIFIED')}>Verify</button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleVerifyDonor(d.donor_id, 'REJECTED')}>Reject</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Add New Hospital</h3>
          <form onSubmit={handleAddHospital}>
            <div className="form-group">
              <label>Hospital Name</label>
              <input className="form-control" required value={newHosp.hospitalName} onChange={(e) => setNewHosp({ ...newHosp, hospitalName: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Address</label>
              <input className="form-control" required value={newHosp.address} onChange={(e) => setNewHosp({ ...newHosp, address: e.target.value })} />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label>Latitude</label>
                <input type="number" step="0.000001" className="form-control" required value={newHosp.latitude} onChange={(e) => setNewHosp({ ...newHosp, latitude: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Longitude</label>
                <input type="number" step="0.000001" className="form-control" required value={newHosp.longitude} onChange={(e) => setNewHosp({ ...newHosp, longitude: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label>Contact Number</label>
              <input className="form-control" required value={newHosp.contactNumber} onChange={(e) => setNewHosp({ ...newHosp, contactNumber: e.target.value })} />
            </div>
            <button type="submit" className="btn btn-primary">Add Hospital</button>
          </form>
        </div>

        <div className="card">
          <h3>Donations Overview ({donations.length})</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Hospital</th>
                  <th>Donor</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {donations.map((don) => (
                  <tr key={don.donation_id}>
                    <td>#{don.donation_id}</td>
                    <td>{don.hospital_name}</td>
                    <td>{don.donor_name} ({don.blood_group})</td>
                    <td><span className="badge badge-teal">{don.donation_status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
