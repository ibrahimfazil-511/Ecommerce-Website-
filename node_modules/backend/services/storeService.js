const productColumns = 'id,name,description,category,price_paisa,stock_quantity,image_path,is_active,created_at,updated_at';
const orderColumns = 'id,user_id,customer_email,customer_name,customer_phone,street_address,city,province,subtotal_paisa,delivery_fee_paisa,total_paisa,payment_method,status,created_at';

function createServiceError(status, safeMessage) {
  const error = new Error(safeMessage);
  error.status = status;
  error.safeMessage = safeMessage;
  return error;
}

function throwStorageError() {
  throw createServiceError(503, 'Store data is temporarily unavailable.');
}

function unwrap(result) {
  if (result.error) throwStorageError();
  return result.data;
}

function mapProduct(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    pricePaisa: Number(row.price_paisa),
    stockQuantity: row.stock_quantity,
    imagePath: row.image_path,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOrderItem(row) {
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    unitPricePaisa: Number(row.unit_price_paisa),
    quantity: row.quantity,
    lineTotalPaisa: Number(row.line_total_paisa),
  };
}

function mapOrder(row, items) {
  return {
    id: row.id,
    customerEmail: row.customer_email,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    streetAddress: row.street_address,
    city: row.city,
    province: row.province,
    subtotalPaisa: Number(row.subtotal_paisa),
    deliveryFeePaisa: Number(row.delivery_fee_paisa),
    totalPaisa: Number(row.total_paisa),
    currency: 'PKR',
    paymentMethod: row.payment_method,
    status: row.status,
    createdAt: row.created_at,
    items: items.map(mapOrderItem),
  };
}

async function getProducts(supabase, { search, category, limit, offset }) {
  let query = supabase
    .from('products')
    .select(productColumns, { count: 'exact' })
    .eq('is_active', true);

  if (search) query = query.ilike('name', `%${search}%`);
  if (category) query = query.eq('category', category);

  const result = await query
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);
  const rows = unwrap(result);

  return {
    items: rows.map(mapProduct),
    total: result.count ?? rows.length,
  };
}

async function getCategories(supabase) {
  const result = await supabase
    .from('products')
    .select('category')
    .eq('is_active', true)
    .order('category', { ascending: true });

  return [...new Set(unwrap(result).map((row) => row.category))];
}

async function getProduct(supabase, id) {
  const result = await supabase
    .from('products')
    .select(productColumns)
    .eq('id', id)
    .eq('is_active', true)
    .maybeSingle();

  const row = unwrap(result);
  return row ? mapProduct(row) : null;
}

async function getAdminProducts(supabase, { search, category, limit, offset }) {
  let query = supabase
    .from('products')
    .select(productColumns, { count: 'exact' });

  if (search) query = query.ilike('name', `%${search}%`);
  if (category) query = query.eq('category', category);

  const result = await query
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);
  const rows = unwrap(result);

  return {
    items: rows.map(mapProduct),
    total: result.count ?? rows.length,
  };
}

async function createProduct(supabase, product) {
  const result = await supabase
    .from('products')
    .insert({
      name: product.name,
      description: product.description,
      category: product.category,
      price_paisa: product.pricePaisa,
      stock_quantity: product.stockQuantity,
      image_path: product.imagePath,
      is_active: product.isActive,
    })
    .select(productColumns)
    .single();

  return mapProduct(unwrap(result));
}

async function updateProduct(supabase, id, product) {
  const result = await supabase
    .from('products')
    .update({
      name: product.name,
      description: product.description,
      category: product.category,
      price_paisa: product.pricePaisa,
      stock_quantity: product.stockQuantity,
      image_path: product.imagePath,
      is_active: product.isActive,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(productColumns)
    .maybeSingle();

  const row = unwrap(result);
  return row ? mapProduct(row) : null;
}

async function deactivateProduct(supabase, id) {
  const result = await supabase
    .from('products')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id')
    .maybeSingle();

  return Boolean(unwrap(result));
}

async function createOrder(supabase, order) {
  const { data, error } = await supabase.rpc('place_store_order', {
    p_items: order.items.map(({ productId, quantity }) => ({ productId, quantity })),
    p_customer_name: order.customerName,
    p_customer_phone: order.customerPhone,
    p_street_address: order.streetAddress,
    p_city: order.city,
    p_province: order.province,
  });

  if (error) {
    if (error.message === 'STORE_INVALID_ORDER') {
      throw createServiceError(400, 'Enter valid checkout details and quantities.');
    }
    if (error.message === 'STORE_AUTH_REQUIRED') {
      throw createServiceError(401, 'Sign in before placing an order.');
    }
    if (error.message === 'STORE_EMAIL_NOT_VERIFIED') {
      throw createServiceError(403, 'Verify your email address before placing an order.');
    }
    if (['STORE_PRODUCT_UNAVAILABLE', 'STORE_STOCK_UNAVAILABLE'].includes(error.message)) {
      throw createServiceError(409, 'One or more products are unavailable in the requested quantity.');
    }
    throwStorageError();
  }

  return data;
}

async function getOrderHistory(supabase) {
  const orderResult = await supabase
    .from('orders')
    .select(orderColumns)
    .order('created_at', { ascending: false });
  const orders = unwrap(orderResult);

  if (orders.length === 0) return [];

  const itemResult = await supabase
    .from('order_items')
    .select('id,order_id,product_id,product_name,unit_price_paisa,quantity,line_total_paisa')
    .in('order_id', orders.map((order) => order.id))
    .order('id', { ascending: true });
  const items = unwrap(itemResult);

  return orders.map((order) => (
    mapOrder(order, items.filter((item) => item.order_id === order.id))
  ));
}

async function getAdminOrders(supabase, { status, limit, offset }) {
  let query = supabase
    .from('orders')
    .select(orderColumns, { count: 'exact' });

  if (status) query = query.eq('status', status);

  const result = await query
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);
  const orders = unwrap(result);
  if (orders.length === 0) return { items: [], total: result.count ?? 0 };

  const itemResult = await supabase
    .from('order_items')
    .select('id,order_id,product_id,product_name,unit_price_paisa,quantity,line_total_paisa')
    .in('order_id', orders.map((order) => order.id))
    .order('id', { ascending: true });
  const items = unwrap(itemResult);

  return {
    items: orders.map((order) => (
      mapOrder(order, items.filter((item) => item.order_id === order.id))
    )),
    total: result.count ?? orders.length,
  };
}

async function getAdminOrder(supabase, id) {
  const orderResult = await supabase
    .from('orders')
    .select(orderColumns)
    .eq('id', id)
    .maybeSingle();
  const order = unwrap(orderResult);
  if (!order) return null;

  const itemResult = await supabase
    .from('order_items')
    .select('id,order_id,product_id,product_name,unit_price_paisa,quantity,line_total_paisa')
    .eq('order_id', id)
    .order('id', { ascending: true });

  return mapOrder(order, unwrap(itemResult));
}

async function updateAdminOrderStatus(supabase, id, status) {
  const { data, error } = await supabase.rpc('admin_update_store_order_status', {
    p_order_id: id,
    p_status: status,
  });

  if (error) {
    if (error.message === 'STORE_ORDER_NOT_FOUND') {
      throw createServiceError(404, 'Order not found.');
    }
    if (error.message === 'STORE_INVALID_ORDER_STATUS') {
      throw createServiceError(400, 'Choose a valid order status.');
    }
    if (error.message === 'STORE_INVALID_STATUS_TRANSITION') {
      throw createServiceError(409, 'This order cannot move to that status.');
    }
    if (error.message === 'STORE_ADMIN_REQUIRED') {
      throw createServiceError(403, 'Store administrator access is required.');
    }
    throwStorageError();
  }

  return data;
}

module.exports = {
  createOrder,
  createProduct,
  deactivateProduct,
  getAdminOrder,
  getAdminOrders,
  getAdminProducts,
  getCategories,
  getOrderHistory,
  getProduct,
  getProducts,
  updateAdminOrderStatus,
  updateProduct,
};
