import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import DonorDashboardPage from './pages/DonorDashboardPage';
import PatientDashboardPage from './pages/PatientDashboardPage';
import HospitalDashboardPage from './pages/HospitalDashboardPage';
import BloodRequestPage from './pages/BloodRequestPage';
import DonorSearchResultsPage from './pages/DonorSearchResultsPage';
import MapViewPage from './pages/MapViewPage';
import DonationHistoryPage from './pages/DonationHistoryPage';
import AdminDashboardPage from './pages/AdminDashboardPage';

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <BrowserRouter>
        <Navbar />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/map" element={<MapViewPage />} />

          <Route
            path="/donor/dashboard"
            element={
              <ProtectedRoute roles={['DONOR']}>
                <DonorDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/donations/history"
            element={
              <ProtectedRoute roles={['DONOR']}>
                <DonationHistoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/patient/dashboard"
            element={
              <ProtectedRoute roles={['PATIENT']}>
                <PatientDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hospital/dashboard"
            element={
              <ProtectedRoute roles={['HOSPITAL']}>
                <HospitalDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/requests/new"
            element={
              <ProtectedRoute roles={['PATIENT', 'HOSPITAL', 'ADMIN']}>
                <BloodRequestPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/requests/:requestId/matches"
            element={
              <ProtectedRoute roles={['PATIENT', 'HOSPITAL', 'ADMIN']}>
                <DonorSearchResultsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute roles={['ADMIN']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </BrowserRouter>
      </SocketProvider>
    </AuthProvider>
  );
}
