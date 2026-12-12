const assert = require('node:assert/strict');
const { test } = require('node:test');
const app = require('../App');

test('GET /api/health returns an ok status', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));

  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  }));

  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/api/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok', message: 'Backend is running' });

  for (const origin of [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]) {
    const preflight = await fetch(`http://127.0.0.1:${port}/store/products`, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    });

    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
    assert.equal(preflight.headers.get('access-control-allow-credentials'), null);
    assert.deepEqual(
      preflight.headers.get('access-control-allow-methods').split(',').map((method) => method.trim()),
      ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    );
    assert.deepEqual(
      preflight.headers.get('access-control-allow-headers').toLowerCase().split(',').map((header) => header.trim()).sort(),
      ['authorization', 'content-type'],
    );
  }
});

test('GET / documents only the e-commerce routes', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));

  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  }));

  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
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
