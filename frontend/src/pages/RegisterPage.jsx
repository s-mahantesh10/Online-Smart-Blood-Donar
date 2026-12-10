import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const VALID_ROLES = ['DONOR', 'PATIENT', 'HOSPITAL', 'ADMIN'];

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryRole = String(searchParams.get('role') || '').toUpperCase();
  const initialRole = VALID_ROLES.includes(queryRole) ? queryRole : 'DONOR';
  const { loginSession } = useAuth();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: initialRole,
    bloodGroup: 'O+',
    latitude: '12.9756',
    longitude: '77.6066',
    lastDonationDate: '',
    hospitalName: '',
    address: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function detectLocation() {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updateField('latitude', pos.coords.latitude.toFixed(6));
        updateField('longitude', pos.coords.longitude.toFixed(6));
      },
      () => setError('Unable to read GPS coordinates; you can enter them manually.')
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.register(form);
      loginSession(res.token, res.user);
      const nextPath = {
        DONOR: '/donor/dashboard',
        PATIENT: '/patient/dashboard',
        HOSPITAL: '/hospital/dashboard',
        ADMIN: '/admin/dashboard'
      }[res.user.role] || '/';
      navigate(nextPath);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 640 }}>
      <div className="card">
        <h2>Create Account</h2>
        <p className="muted">Register as a Blood Donor, Patient, Hospital Blood Bank, or Admin.</p>
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Account Role</label>
            <select
              className="form-control"
              value={form.role}
              onChange={(e) => updateField('role', e.target.value)}
            >
              <option value="DONOR">Donor</option>
              <option value="PATIENT">Patient / Family Requester</option>
              <option value="HOSPITAL">Hospital / Blood Bank</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>

          <div className={form.role === 'ADMIN' ? '' : 'grid-2'}>
            <div className="form-group">
              <label>{form.role === 'ADMIN' ? 'Admin Name' : 'Full Name / Contact Person'}</label>
              <input
                className="form-control"
                required
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
              />
            </div>
            {form.role !== 'ADMIN' && (
              <div className="form-group">
                <label>Phone Number</label>
                <input
                  className="form-control"
                  required
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                className="form-control"
                required
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Password (min 6 chars)</label>
              <input
                type="password"
                minLength={6}
                className="form-control"
                required
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
              />
            </div>
          </div>

          {form.role === 'DONOR' && (
            <>
              <div className="grid-2">
                <div className="form-group">
                  <label>Blood Group</label>
                  <select
                    className="form-control"
                    value={form.bloodGroup}
                    onChange={(e) => updateField('bloodGroup', e.target.value)}
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Last Donation Date (optional)</label>
                  <input
                    type="date"
                    className="form-control"
                    value={form.lastDonationDate}
                    onChange={(e) => updateField('lastDonationDate', e.target.value)}
                  />
                </div>
              </div>
            </>
          )}

          {form.role === 'HOSPITAL' && (
            <div className="grid-2">
              <div className="form-group">
                <label>Hospital Name</label>
                <input
                  className="form-control"
                  required
                  value={form.hospitalName}
                  onChange={(e) => updateField('hospitalName', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Hospital Address</label>
                <input
                  className="form-control"
                  required
                  value={form.address}
                  onChange={(e) => updateField('address', e.target.value)}
                />
              </div>
            </div>
          )}

          {(form.role === 'DONOR' || form.role === 'HOSPITAL') && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <strong>Geographical Coordinates</strong>
                <button type="button" className="btn btn-outline btn-sm" onClick={detectLocation}>
                  Use Browser Location
                </button>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Latitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    className="form-control"
                    required
                    value={form.latitude}
                    onChange={(e) => updateField('latitude', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Longitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    className="form-control"
                    required
                    value={form.longitude}
                    onChange={(e) => updateField('longitude', e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="muted" style={{ marginTop: '1rem' }}>
          Already registered? <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>Sign in here</Link>
        </p>
      </div>
    </div>
  );
}
