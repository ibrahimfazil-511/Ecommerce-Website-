const assert = require('node:assert/strict');
const { test } = require('node:test');
const { requireVerifiedEmail } = require('../middleware/authenticateUser');

function createResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('checkout rejects an account without a verified email', () => {
  const req = { authUser: { emailConfirmedAt: null } };
  const res = createResponse();
  let continued = false;

  requireVerifiedEmail(req, res, () => {
    continued = true;
  });

  assert.equal(res.statusCode, 403);
  assert.deepEqual(res.body, { message: 'Verify your email address before placing an order.' });
  assert.equal(continued, false);
});

test('checkout accepts an account with a verified email', () => {
  const req = { authUser: { emailConfirmedAt: '2026-12-08T00:00:00.000Z' } };
  const res = createResponse();
  let continued = false;

  requireVerifiedEmail(req, res, () => {
    continued = true;
  });

  assert.equal(res.statusCode, null);
  assert.equal(continued, true);
});
