import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="container">
        <div className="card">
          <span className="spinner" /> Verifying session...
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container">
        <div className="alert alert-error">
          Access denied: your account role ({user.role}) cannot view this page.
        </div>
      </div>
    );
  }

  return children;
}
