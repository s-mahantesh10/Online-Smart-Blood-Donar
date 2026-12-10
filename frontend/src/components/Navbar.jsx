import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { connected, alertHistory = [], clearHistory } = useSocket() || {};
  const [showInbox, setShowInbox] = useState(false);
  const navigate = useNavigate();

  function handleLogout() {
    setShowInbox(false);
    logout();
    navigate('/login');
  }

  const dashboardPath = user
    ? {
        DONOR: '/donor/dashboard',
        PATIENT: '/patient/dashboard',
        HOSPITAL: '/hospital/dashboard',
        ADMIN: '/admin/dashboard'
      }[user.role] || '/'
    : '/';

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          <span>+</span>
          <span>Smart Blood Donor Finder</span>
        </Link>

        <nav className="nav-links">
          <NavLink to="/" className="nav-link">Home</NavLink>
          <NavLink to="/map" className="nav-link">Map View</NavLink>

          {user && (
            <NavLink to={dashboardPath} className="nav-link">
              Dashboard
            </NavLink>
          )}

          {user && ['PATIENT', 'HOSPITAL', 'ADMIN'].includes(user.role) && (
            <NavLink to="/requests/new" className="nav-link">
              Request Blood
            </NavLink>
          )}

          {user && user.role === 'DONOR' && (
            <NavLink to="/donations/history" className="nav-link">
              Donation History
            </NavLink>
          )}

          {!user ? (
            <>
              <NavLink to="/login" className="nav-link">Login</NavLink>
              <Link to="/register" className="btn btn-primary btn-sm">Register</Link>
            </>
          ) : (
            <>
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="status-pill"
                  style={{ cursor: 'pointer' }}
                  onClick={() => setShowInbox((v) => !v)}
                  title="Real-time alerts feed"
                >
                  <span className={`status-dot ${connected ? 'ok' : ''}`} />
                  Alerts ({alertHistory.length})
                </button>
                {showInbox && (
                  <div className="alert-popover">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <strong>Live Notifications</strong>
                      {alertHistory.length > 0 && (
                        <button type="button" className="btn btn-outline btn-sm" onClick={clearHistory}>
                          Clear
                        </button>
                      )}
                    </div>
                    {alertHistory.length === 0 ? (
                      <div className="muted">No live alerts received in this session.</div>
                    ) : (
                      alertHistory.map((item) => (
                        <div key={item.id} style={{ borderTop: '1px solid var(--border)', padding: '0.45rem 0', fontSize: '0.82rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <strong>{item.title}</strong>
                            <span className="muted" style={{ fontSize: '0.75rem' }}>{item.receivedAt}</span>
                          </div>
                          <div className="muted">{item.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
              <span className="status-pill">
                <span className="status-dot ok" />
                {user.name} ({user.role})
              </span>
              <button type="button" onClick={handleLogout} className="btn btn-outline btn-sm">
                Logout
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
