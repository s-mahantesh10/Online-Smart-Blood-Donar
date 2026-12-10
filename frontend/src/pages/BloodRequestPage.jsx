import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import ClinicalDisclaimerBanner from '../components/ClinicalDisclaimerBanner';
import LeafletMap from '../components/LeafletMap';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const URGENCY_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export default function BloodRequestPage() {
  const navigate = useNavigate();
  const [hospitals, setHospitals] = useState([]);
  const [network, setNetwork] = useState({ nodes: [], edges: [] });
  const [hospitalMode, setHospitalMode] = useState('REGISTERED');
  const [form, setForm] = useState({
    hospitalId: '',
    customHospitalName: '',
    customHospitalAddress: '',
    customLatitude: '12.971600',
    customLongitude: '77.594600',
    requiredBloodGroup: 'A+',
    unitsRequired: 1,
    urgencyLevel: 'CRITICAL',
    requiredBy: '',
    autoEscalate: true,
    waitSecondsPerStage: 45
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.listHospitals(), api.getRoadNetwork()])
      .then(([hospRes, netRes]) => {
        const list = hospRes.hospitals || [];
        setHospitals(list);
        setNetwork(netRes);
        if (list.length > 0) {
          setForm((prev) => ({ ...prev, hospitalId: String(list[0].hospital_id) }));
        } else {
          setHospitalMode('CUSTOM');
        }
      })
      .catch((err) => setError(err.message));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        requiredBloodGroup: form.requiredBloodGroup,
        unitsRequired: Number(form.unitsRequired),
        urgencyLevel: form.urgencyLevel,
        requiredBy: form.requiredBy || null,
        autoEscalate: form.autoEscalate,
        waitSecondsPerStage: Number(form.waitSecondsPerStage)
      };

      if (hospitalMode === 'REGISTERED') {
        payload.hospitalId = Number(form.hospitalId);
      } else {
        payload.customHospitalName = form.customHospitalName;
        payload.customHospitalAddress = form.customHospitalAddress;
        payload.customLatitude = Number(form.customLatitude);
        payload.customLongitude = Number(form.customLongitude);
      }

      const res = await api.createBloodRequest(payload);
      navigate(`/requests/${res.request.request_id}/matches`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <ClinicalDisclaimerBanner />
      <div className="card">
        <h2>Submit Emergency Blood Request</h2>
        <p className="muted">
          Launches Stage 1 matching within <strong>5 km</strong> via Java DSA and automatically
          escalates to <strong>10 km → 20 km → Blood Banks &amp; Admins</strong> if no donor responds.
        </p>
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Hospital Selection Mode</label>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${hospitalMode === 'REGISTERED' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setHospitalMode('REGISTERED')}
                disabled={hospitals.length === 0}
              >
                Registered Hospital
              </button>
              <button
                type="button"
                className={`btn btn-sm ${hospitalMode === 'CUSTOM' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setHospitalMode('CUSTOM')}
              >
                Enter Hospital Name &amp; Location
              </button>
            </div>
          </div>

          {hospitalMode === 'REGISTERED' ? (
            <div className="form-group">
              <label>Receiving Hospital</label>
              <select
                className="form-control"
                required
                value={form.hospitalId}
                onChange={(e) => setForm({ ...form, hospitalId: e.target.value })}
              >
                {hospitals.map((h) => (
                  <option key={h.hospital_id} value={h.hospital_id}>
                    {h.hospital_name} — {h.address}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div className="grid-2">
                <div className="form-group">
                  <label>Hospital Name</label>
                  <input
                    className="form-control"
                    required
                    placeholder="e.g. Apollo Emergency Center"
                    value={form.customHospitalName}
                    onChange={(e) => setForm({ ...form, customHospitalName: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Hospital Address / Landmark</label>
                  <input
                    className="form-control"
                    placeholder="e.g. Bannerghatta Road"
                    value={form.customHospitalAddress}
                    onChange={(e) => setForm({ ...form, customHospitalAddress: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Click Map to Pin Hospital Location</label>
                <LeafletMap
                  height={210}
                  hospitals={hospitals}
                  roadNodes={network.nodes || []}
                  roadEdges={network.edges || []}
                  selectedPoint={[Number(form.customLatitude), Number(form.customLongitude)]}
                  onPickLocation={(lat, lng) => setForm((prev) => ({
                    ...prev,
                    customLatitude: String(lat),
                    customLongitude: String(lng)
                  }))}
                />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Hospital Latitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    className="form-control"
                    required
                    value={form.customLatitude}
                    onChange={(e) => setForm({ ...form, customLatitude: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Hospital Longitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    className="form-control"
                    required
                    value={form.customLongitude}
                    onChange={(e) => setForm({ ...form, customLongitude: e.target.value })}
                  />
                </div>
              </div>
            </>
          )}

          <div className="grid-3">
            <div className="form-group">
              <label>Required Blood Group</label>
              <select
                className="form-control"
                value={form.requiredBloodGroup}
                onChange={(e) => setForm({ ...form, requiredBloodGroup: e.target.value })}
              >
                {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Required Quantity (Units)</label>
              <input
                type="number"
                min={1}
                max={20}
                className="form-control"
                required
                value={form.unitsRequired}
                onChange={(e) => setForm({ ...form, unitsRequired: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Emergency Priority</label>
              <select
                className="form-control"
                value={form.urgencyLevel}
                onChange={(e) => setForm({ ...form, urgencyLevel: e.target.value })}
              >
                {URGENCY_LEVELS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label>Required Date &amp; Time (Optional — must be future)</label>
              <input
                type="datetime-local"
                min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                className="form-control"
                value={form.requiredBy}
                onChange={(e) => setForm({ ...form, requiredBy: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Escalation Wait Time per Radius (seconds)</label>
              <input
                type="number"
                min={10}
                max={3600}
                className="form-control"
                value={form.waitSecondsPerStage}
                onChange={(e) => setForm({ ...form, waitSecondsPerStage: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.autoEscalate}
                onChange={(e) => setForm({ ...form, autoEscalate: e.target.checked })}
              />
              Enable Automatic Emergency Escalation (5 km → 10 km → 20 km → Blood Banks &amp; Admins)
            </label>
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Running Stage 1 (5 km) DSA Matching...' : 'Submit Emergency Request'}
          </button>
        </form>
      </div>
    </div>
  );
}
