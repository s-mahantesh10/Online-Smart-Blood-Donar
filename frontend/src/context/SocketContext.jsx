import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

function getSocketBaseUrl() {
  const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
  return apiBase.replace(/\/api\/?$/, '');
}

function playSoftAlertTone() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Ignore autoplay restriction if user has not interacted yet
  }
}

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [alertHistory, setAlertHistory] = useState([]);

  function pushAlert(type, title, message, payload = null) {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      title,
      message,
      payload,
      receivedAt: new Date().toLocaleTimeString()
    };
    setAlerts((prev) => [entry, ...prev].slice(0, 4));
    setAlertHistory((prev) => [entry, ...prev].slice(0, 20));
    if (type === 'danger') {
      playSoftAlertTone();
    }
  }

  function dismissAlert(id) {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }

  function clearHistory() {
    setAlertHistory([]);
    setAlerts([]);
  }

  useEffect(() => {
    const token = localStorage.getItem('sbd_token');
    if (!user || !token) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setConnected(false);
      }
      return;
    }

    const client = io(getSocketBaseUrl(), {
      auth: { token },
      transports: ['websocket', 'polling']
    });

    client.on('connect', () => setConnected(true));
    client.on('disconnect', () => setConnected(false));

    client.on('emergency:new_match', (data) => {
      pushAlert('danger', 'Emergency Blood Match', data.message, data);
    });

    client.on('request:fulfilled', (data) => {
      pushAlert('success', 'Request Fulfilled', data.message, data);
    });

    client.on('request:cancelled', (data) => {
      pushAlert('warning', 'Request Cancelled', data.message, data);
    });

    client.on('request:expired', (data) => {
      pushAlert('warning', 'Request Expired', data.message, data);
    });

    client.on('request:donor_responded', (data) => {
      pushAlert('info', 'Donor Responded', data.message, data);
    });

    client.on('emergency:admin_bloodbank_alert', (data) => {
      pushAlert('danger', '20 km Escalation Alert', data.message, data);
    });

    client.on('donor:verification_updated', (data) => {
      pushAlert('success', 'Verification Updated', data.message, data);
    });

    client.on('donor:donation_updated', (data) => {
      pushAlert('info', 'Donation Status Updated', data.message, data);
    });

    setSocket(client);
    return () => {
      client.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [user?.user_id]);

  return (
    <SocketContext.Provider value={{ socket, connected, alerts, alertHistory, dismissAlert, clearHistory }}>
      {children}
      {alerts.length > 0 && (
        <div className="toast-stack" aria-live="polite">
          {alerts.map((a) => (
            <div key={a.id} className={`toast toast-${a.type}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <strong>{a.title}</strong>
                <button
                  type="button"
                  className="toast-close"
                  onClick={() => dismissAlert(a.id)}
                  aria-label="Close notification"
                >
                  ×
                </button>
              </div>
              <div style={{ fontSize: '0.86rem', marginTop: '0.25rem' }}>{a.message}</div>
            </div>
          ))}
        </div>
      )}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
