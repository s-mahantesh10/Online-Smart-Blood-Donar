const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('sbd_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    cache: 'no-store',
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export const api = {
  health: () => apiRequest('/health'),
  register: (payload) => apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => apiRequest('/auth/me'),

  getDonorProfile: () => apiRequest('/donors/me'),
  saveDonorProfile: (payload) => apiRequest('/donors/me', { method: 'PUT', body: JSON.stringify(payload) }),
  updateAvailability: (availabilityStatus) =>
    apiRequest('/donors/me/availability', { method: 'PATCH', body: JSON.stringify({ availabilityStatus }) }),
  getDonorNotifications: () => apiRequest('/donors/notifications'),
  respondNotification: (notificationId, decision) =>
    apiRequest(`/donors/notifications/${notificationId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ decision })
    }),
  getDonorDonations: () => apiRequest('/donors/donations'),

  listHospitals: () => apiRequest('/hospitals'),
  getRoadNetwork: () => apiRequest('/hospitals/road-network'),
  createHospital: (payload) => apiRequest('/hospitals', { method: 'POST', body: JSON.stringify(payload) }),
  listHospitalDonations: () => apiRequest('/hospitals/donations'),
  verifyDonation: (donationId, donationStatus) =>
    apiRequest(`/hospitals/donations/${donationId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ donationStatus })
    }),

  createBloodRequest: (payload) => apiRequest('/requests', { method: 'POST', body: JSON.stringify(payload) }),
  listRequests: () => apiRequest('/requests'),
  getRequestMatches: (requestId, radiusKm) =>
    apiRequest(`/requests/${requestId}/matches${radiusKm ? `?radiusKm=${radiusKm}` : ''}`),
  getRequestTracking: (requestId) => apiRequest(`/requests/${requestId}/tracking`),
  escalateRequestNow: (requestId) => apiRequest(`/requests/${requestId}/escalate`, { method: 'POST' }),
  notifyMatchedDonors: (requestId, donorIds) =>
    apiRequest(`/requests/${requestId}/notify`, {
      method: 'POST',
      body: JSON.stringify({ donorIds })
    }),
  updateRequestStatus: (requestId, requestStatus) =>
    apiRequest(`/requests/${requestId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ requestStatus })
    }),
  updateRequest: (requestId, payload) =>
    apiRequest(`/requests/${requestId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  computeRoute: (payload) => apiRequest('/requests/route', { method: 'POST', body: JSON.stringify(payload) }),

  getAdminStats: () => apiRequest('/admin/stats'),
  getAdminUsers: () => apiRequest('/admin/users'),
  getAdminDonors: () => apiRequest('/admin/donors'),
  verifyDonor: (donorId, verificationStatus) =>
    apiRequest(`/admin/donors/${donorId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationStatus })
    }),
  getAdminDonations: () => apiRequest('/admin/donations')
};
