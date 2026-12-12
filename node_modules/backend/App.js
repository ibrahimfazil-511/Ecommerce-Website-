const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config();
}

const storeRoutes = require('./routes/storeRoutes');

const app = express();
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port between 1 and 65535.');
}
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...((process.env.FRONTEND_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)),
];

app.use(helmet());
app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '10kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Backend is running' });
});

app.get('/', (req, res) => {
  res.json({
    message: 'E-commerce API is running',
    endpoints: [
      'GET /store/products',
      'GET /store/categories',
      'GET /store/products/:id',
      'POST /store/orders',
      'GET /store/orders',
      'GET /store/admin/products',
      'POST /store/admin/products',
      'PUT /store/admin/products/:id',
      'DELETE /store/admin/products/:id',
      'GET /store/admin/orders',
      'GET /store/admin/orders/:id',
      'PATCH /store/admin/orders/:id/status',
    ],
  });
});

app.use('/store', storeRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  const status = Number.isInteger(err.status) && err.status >= 400 && err.status <= 599
    ? err.status
    : 500;
  if (status >= 500) {
    console.error(`Request failed with status ${status}:`, err);
  }
  const message = err.safeMessage
    || (status === 503
      ? 'Store data is temporarily unavailable.'
      : status >= 500 ? 'Internal server error' : 'Request could not be completed.');
  res.status(status).json({
    message,
    ...(status >= 500 ? { debugError: err?.message || String(err) } : {}),
  });
});

if (require.main === module) {
  const server = app.listen(port, () => {
    console.log(`Backend API listening on http://localhost:${port}`);
  });
  server.on('error', (error) => {
    console.error(`Backend failed to start (${error.code || 'unknown error'}).`);
    process.exitCode = 1;
  });
}

module.exports = app;