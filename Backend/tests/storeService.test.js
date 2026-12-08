const assert = require('node:assert/strict');
const { test } = require('node:test');
const storeService = require('../services/storeService');

test('checkout delegates only product IDs, quantities, and delivery details to the atomic RPC', async () => {
  const expectedOrder = {
    orderId: 'order-1',
    status: 'placed',
    subtotalPaisa: 250000,
    deliveryFeePaisa: 50000,
    totalPaisa: 300000,
  };
  let rpcName;
  let rpcArguments;
  const client = {
    async rpc(name, args) {
      rpcName = name;
      rpcArguments = args;
      return { data: expectedOrder, error: null };
    },
  };

  const result = await storeService.createOrder(client, {
    items: [{ productId: 'product-1', quantity: 2, pricePaisa: 1 }],
    customerName: 'Customer',
    customerPhone: '03001234567',
    streetAddress: 'Main Road',
    city: 'Lahore',
    province: 'Punjab',
    userId: 'client-controlled-user',
    totalPaisa: 1,
  });

  assert.equal(rpcName, 'place_store_order');
  assert.deepEqual(rpcArguments, {
    p_items: [{ productId: 'product-1', quantity: 2 }],
    p_customer_name: 'Customer',
    p_customer_phone: '03001234567',
    p_street_address: 'Main Road',
    p_city: 'Lahore',
    p_province: 'Punjab',
  });
  assert.equal(result, expectedOrder);
});

test('checkout stock conflicts become safe client errors', async () => {
  const client = {
    async rpc() {
      return {
        data: null,
        error: { message: 'STORE_STOCK_UNAVAILABLE', details: 'private database detail' },
      };
    },
  };

  await assert.rejects(
    storeService.createOrder(client, { items: [] }),
    (error) => error.status === 409
      && error.safeMessage === 'One or more products are unavailable in the requested quantity.'
      && !error.safeMessage.includes('private database detail'),
  );
});

for (const [rpcError, status, safeMessage] of [
  ['STORE_AUTH_REQUIRED', 401, 'Sign in before placing an order.'],
  ['STORE_EMAIL_NOT_VERIFIED', 403, 'Verify your email address before placing an order.'],
]) {
  test(`checkout maps ${rpcError} to a safe client error`, async () => {
    const client = {
      async rpc() {
        return { data: null, error: { message: rpcError } };
      },
    };

    await assert.rejects(
      storeService.createOrder(client, { items: [] }),
      (error) => error.status === status && error.safeMessage === safeMessage,
    );
  });
}

test('admin order status changes use the restricted database RPC', async () => {
  const expected = { orderId: 'order-1', status: 'processing' };
  let rpcName;
  let rpcArguments;
  const client = {
    async rpc(name, args) {
      rpcName = name;
      rpcArguments = args;
      return { data: expected, error: null };
    },
  };

  const result = await storeService.updateAdminOrderStatus(client, 'order-1', 'processing');

  assert.equal(rpcName, 'admin_update_store_order_status');
  assert.deepEqual(rpcArguments, {
    p_order_id: 'order-1',
    p_status: 'processing',
  });
  assert.equal(result, expected);
});

test('invalid admin order transitions become safe conflict errors', async () => {
  const client = {
    async rpc() {
      return {
        data: null,
        error: { message: 'STORE_INVALID_STATUS_TRANSITION', details: 'private database detail' },
      };
    },
  };

  await assert.rejects(
    storeService.updateAdminOrderStatus(client, 'order-1', 'delivered'),
    (error) => error.status === 409
      && error.safeMessage === 'This order cannot move to that status.'
      && !error.safeMessage.includes('private database detail'),
  );
});

test('admin order list applies status filtering and returns item snapshots', async () => {
  const orderRow = {
    id: 'order-2',
    customer_email: 'customer@example.com',
    customer_name: 'Customer',
    customer_phone: '03001234567',
    street_address: 'Main Road',
    city: 'Lahore',
    province: 'Punjab',
    subtotal_paisa: 250000,
    delivery_fee_paisa: 50000,
    total_paisa: 300000,
    payment_method: 'cod',
    status: 'placed',
    created_at: '2026-12-08T00:00:00.000Z',
  };
  const itemRow = {
    id: 'item-2',
    order_id: orderRow.id,
    product_id: 'product-2',
    product_name: 'Everyday object',
    unit_price_paisa: 250000,
    quantity: 1,
    line_total_paisa: 250000,
  };
  const calls = [];

  function createQuery(table, data, count) {
    return {
      select(columns, options) {
        calls.push(['select', table, columns, options]);
        return this;
      },
      eq(field, value) {
        calls.push(['eq', table, field, value]);
        return this;
      },
      order(field, options) {
        calls.push(['order', table, field, options]);
        return this;
      },
      range(from, to) {
        calls.push(['range', table, from, to]);
        return this;
      },
      in(field, values) {
        calls.push(['in', table, field, values]);
        return this;
      },
      then(resolve, reject) {
        return Promise.resolve({ data, count, error: null }).then(resolve, reject);
      },
    };
  }

  const client = {
    from(table) {
      return table === 'orders'
        ? createQuery(table, [orderRow], 1)
        : createQuery(table, [itemRow], null);
    },
  };

  const result = await storeService.getAdminOrders(client, {
    status: 'placed',
    limit: 20,
    offset: 0,
  });

  assert.ok(calls.some((call) => (
    call[0] === 'eq' && call[1] === 'orders' && call[2] === 'status' && call[3] === 'placed'
  )));
  assert.deepEqual(result, {
    items: [{
      id: 'order-2',
      customerEmail: 'customer@example.com',
      customerName: 'Customer',
      customerPhone: '03001234567',
      streetAddress: 'Main Road',
      city: 'Lahore',
      province: 'Punjab',
      subtotalPaisa: 250000,
      deliveryFeePaisa: 50000,
      totalPaisa: 300000,
      currency: 'PKR',
      paymentMethod: 'cod',
      status: 'placed',
      createdAt: '2026-12-08T00:00:00.000Z',
      items: [{
        id: 'item-2',
        productId: 'product-2',
        productName: 'Everyday object',
        unitPricePaisa: 250000,
        quantity: 1,
        lineTotalPaisa: 250000,
      }],
    }],
    total: 1,
  });
});
