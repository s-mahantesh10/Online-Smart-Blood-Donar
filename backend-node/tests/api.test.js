const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');

const app = require('../server');
const { getCompatibleDonorGroups } = require('../services/compatibilityHelper');
const { EscalationPriorityQueue } = require('../services/escalationService');
const { getJwtSecret } = require('../middleware/authMiddleware');
const { isValidBloodGroup, isValidCoordinates, isValidEmail } = require('../middleware/validators');

function requestJson(server, method, path, headers = {}) {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: address.port,
        path,
        method,
        headers
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw || '{}') });
          } catch {
            resolve({ status: res.statusCode, body: raw });
          }
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

test('ABO/Rh preliminary compatibility helper returns expected donor groups', () => {
  assert.deepEqual(getCompatibleDonorGroups('O-'), ['O-']);
  assert.deepEqual(getCompatibleDonorGroups('O+'), ['O-', 'O+']);
  assert.deepEqual(getCompatibleDonorGroups('A+'), ['O-', 'O+', 'A-', 'A+']);
  assert.deepEqual(getCompatibleDonorGroups('AB+').length, 8);
});

test('Input validators reject malformed inputs', () => {
  assert.equal(isValidEmail('doctor@hospital.org'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidBloodGroup('ab-'), true);
  assert.equal(isValidBloodGroup('X+'), false);
  assert.equal(isValidCoordinates(12.9716, 77.5946), true);
  assert.equal(isValidCoordinates(120, 77.5946), false);
});

test('Protected endpoints enforce JWT auth and role-based access control', async () => {
  const server = app.listen(0);
  try {
    const unauth = await requestJson(server, 'GET', '/api/admin/stats');
    assert.equal(unauth.status, 401);

    const donorToken = jwt.sign(
      { userId: 99, role: 'DONOR', name: 'Donor User', email: 'd@example.com' },
      getJwtSecret(),
      { expiresIn: '1h' }
    );

    const forbidden = await requestJson(server, 'GET', '/api/admin/stats', {
      Authorization: `Bearer ${donorToken}`
    });
    assert.equal(forbidden.status, 403);

    const unknown = await requestJson(server, 'GET', '/api/non-existent');
    assert.equal(unknown.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('EscalationPriorityQueue prioritizes CRITICAL requests before MEDIUM/LOW', () => {
  const weights = { CRITICAL: 1, HIGH: 2, MEDIUM: 3, LOW: 4 };
  const pq = new EscalationPriorityQueue((a, b) => weights[a.urgency_level] - weights[b.urgency_level]);
  pq.insert({ request_id: 1, urgency_level: 'LOW' });
  pq.insert({ request_id: 2, urgency_level: 'CRITICAL' });
  pq.insert({ request_id: 3, urgency_level: 'HIGH' });

  assert.equal(pq.extractMin().request_id, 2);
  assert.equal(pq.extractMin().request_id, 3);
  assert.equal(pq.extractMin().request_id, 1);
});
