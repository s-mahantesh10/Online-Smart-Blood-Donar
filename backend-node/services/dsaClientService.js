function getDsaBaseUrl() {
  return process.env.DSA_SERVICE_URL || 'http://localhost:8081';
}

async function callDsaEndpoint(path, options = {}) {
  const url = `${getDsaBaseUrl()}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    signal: AbortSignal.timeout(8000)
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || `Java DSA service error (${response.status})`);
    err.statusCode = response.status >= 400 && response.status < 500 ? response.status : 502;
    throw err;
  }
  return data;
}

async function checkDsaHealth() {
  return callDsaEndpoint('/api/dsa/health', { method: 'GET' });
}

async function matchDonorsWithDsa(payload) {
  return callDsaEndpoint('/api/dsa/match', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

async function calculateRouteWithDsa(payload) {
  return callDsaEndpoint('/api/dsa/route', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

module.exports = {
  checkDsaHealth,
  matchDonorsWithDsa,
  calculateRouteWithDsa
};
