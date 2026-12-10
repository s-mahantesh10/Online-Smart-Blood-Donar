const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const db = require('./config/db');
const { initSocket } = require('./config/socket');
const { apiRateLimiter } = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');
const { checkDsaHealth } = require('./services/dsaClientService');
const { startEscalationScheduler } = require('./services/escalationService');

const authRoutes = require('./routes/authRoutes');
const donorRoutes = require('./routes/donorRoutes');
const requestRoutes = require('./routes/requestRoutes');
const hospitalRoutes = require('./routes/hospitalRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173'
}));
app.use(express.json({ limit: '1mb' }));
app.use('/api', apiRateLimiter);

app.get('/api/health', async (req, res) => {
  let dbConnected = false;
  let dsaStatus = 'unreachable';

  try {
    dbConnected = await db.testConnection();
  } catch {
    dbConnected = false;
  }

  try {
    const dsa = await checkDsaHealth();
    dsaStatus = dsa.status || 'ok';
  } catch {
    dsaStatus = 'unreachable';
  }

  res.status(200).json({
    status: 'ok',
    service: 'smart-blood-donor-backend',
    mysql: dbConnected ? 'connected' : 'disconnected',
    dsaService: dsaStatus,
    dsaServiceUrl: process.env.DSA_SERVICE_URL || 'http://localhost:8081',
    realtime: 'socket.io',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/donors', donorRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/hospitals', hospitalRoutes);
app.use('/api/admin', adminRoutes);

app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use(errorHandler);

if (require.main === module) {
  const httpServer = http.createServer(app);
  initSocket(httpServer);
  startEscalationScheduler();

  httpServer.listen(PORT, () => {
    console.log(`Node.js + Socket.IO backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;
