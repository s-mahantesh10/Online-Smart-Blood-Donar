import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('sbd_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('sbd_token')));

  useEffect(() => {
    const token = localStorage.getItem('sbd_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then((res) => {
        setUser(res.user);
        localStorage.setItem('sbd_user', JSON.stringify(res.user));
      })
      .catch(() => {
        localStorage.removeItem('sbd_token');
        localStorage.removeItem('sbd_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  function loginSession(token, userData) {
    localStorage.setItem('sbd_token', token);
    localStorage.setItem('sbd_user', JSON.stringify(userData));
    setUser(userData);
  }

  function logout() {
    localStorage.removeItem('sbd_token');
    localStorage.removeItem('sbd_user');
    setUser(null);
  }

  function updateUser(userData) {
    if (!userData) return;
    localStorage.setItem('sbd_user', JSON.stringify(userData));
    setUser(userData);
  }

  return (
    <AuthContext.Provider value={{ user, loading, loginSession, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
