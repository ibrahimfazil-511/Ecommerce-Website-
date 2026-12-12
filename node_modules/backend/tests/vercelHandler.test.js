const assert = require('node:assert/strict');
const { test } = require('node:test');
const { normalizeApiPath } = require('../../api');

test('serverless adapter restores the original store route and query', () => {
  assert.equal(
    normalizeApiPath('/api/index?__vercel_path=store/products&limit=10'),
    '/store/products?limit=10',
  );
});

test('serverless adapter preserves the health route and removes its routing parameter', () => {
  assert.equal(
    normalizeApiPath('/api/index?__vercel_path=health&check=1'),
    '/api/health?check=1',
  );
});
