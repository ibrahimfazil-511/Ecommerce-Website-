const assert = require('node:assert/strict');
const { test } = require('node:test');
const app = require('../App');

test('store account and admin routes require an authenticated session', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));

  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  }));

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const protectedRequests = [
    ['POST', '/store/orders'],
    ['GET', '/store/orders'],
    ['GET', '/store/admin/products'],
    ['POST', '/store/admin/products'],
    ['PUT', '/store/admin/products/00000000-0000-4000-8000-000000000001'],
    ['DELETE', '/store/admin/products/00000000-0000-4000-8000-000000000001'],
    ['GET', '/store/admin/orders'],
    ['GET', '/store/admin/orders/00000000-0000-4000-8000-000000000001'],
    ['PATCH', '/store/admin/orders/00000000-0000-4000-8000-000000000001/status'],
  ];

  for (const [method, path] of protectedRequests) {
    const response = await fetch(`${baseUrl}${path}`, { method });
    assert.equal(response.status, 401, `${method} ${path} should require sign-in`);
    assert.deepEqual(await response.json(), { message: 'A valid sign-in session is required.' });
  }

  for (const path of ['/dashboard', '/settings', '/tasks', '/contacts']) {
    const response = await fetch(`${baseUrl}${path}`);
    assert.equal(response.status, 404, `${path} should not be a workspace route`);
    assert.deepEqual(await response.json(), { message: 'Route not found' });
  }

  const healthResponse = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthResponse.status, 200);
  assert.deepEqual(await healthResponse.json(), {
    status: 'ok',
    message: 'Backend is running',
  });
});
