const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  authenticateOptionalUser,
  authenticateUser,
  requireVerifiedEmail,
} = require('../middleware/authenticateUser');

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

test('public optional auth falls back to anonymous access for invalid bearer tokens', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousAnonKey = process.env.SUPABASE_ANON_KEY;
  const previousFetch = global.fetch;
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
  global.fetch = async () => ({
    ok: false,
    status: 401,
    statusText: 'Unauthorized',
    headers: { get: () => null },
    json: async () => ({ message: 'Invalid JWT', code: 'invalid_token' }),
  });

  try {
    const request = {
      get: () => 'Bearer expired-token',
    };
    const response = createResponse();
    let continued = false;

    await authenticateOptionalUser(request, response, () => {
      continued = true;
    });

    assert.equal(response.statusCode, null);
    assert.equal(request.authUser, null);
    assert.ok(request.supabase);
    assert.equal(continued, true);

    const protectedResponse = createResponse();
    await authenticateUser(request, protectedResponse, () => {
      assert.fail('Protected routes must not accept an invalid bearer token.');
    });

    assert.equal(protectedResponse.statusCode, 401);
    assert.deepEqual(protectedResponse.body, {
      message: 'A valid sign-in session is required.',
    });
  } finally {
    global.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousAnonKey === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = previousAnonKey;
  }
});
