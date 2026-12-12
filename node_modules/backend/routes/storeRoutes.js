const express = require('express');
const { z } = require('zod');
const {
  authenticateOptionalUser,
  authenticateUser,
  requireVerifiedEmail,
  requireStoreAdmin,
} = require('../middleware/authenticateUser');
const storeService = require('../services/storeService');

const router = express.Router();

const productIdSchema = z.string().uuid();
const orderStatuses = ['placed', 'processing', 'shipped', 'delivered', 'cancelled'];
const paginationSchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.preprocess(
    (value) => (typeof value === 'string' && !value.trim() ? undefined : value),
    z.string().trim().min(1).max(80).optional(),
  ),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
});
const adminOrdersQuerySchema = z.object({
  status: z.preprocess(
    (value) => (typeof value === 'string' && !value.trim() ? undefined : value),
    z.enum(orderStatuses).optional(),
  ),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
});
const orderStatusSchema = z.object({
  status: z.enum(orderStatuses),
});
const productSchema = z.object({
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).default(''),
  category: z.string().trim().min(1).max(80),
  pricePaisa: z.number().int().min(0).max(1000000000000),
  stockQuantity: z.number().int().min(0).max(2147483647),
  imagePath: z.string()
    .regex(/^products\/[a-f0-9-]{36}\/[a-zA-Z0-9-]+\.(?:jpg|jpeg|png|webp)$/i)
    .nullable()
    .optional()
    .default(null),
  isActive: z.boolean().default(true),
});
const checkoutSchema = z.object({
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().int().min(1).max(99),
  })).min(1).max(50).refine(
    (items) => new Set(items.map((item) => item.productId)).size === items.length,
    'Duplicate products are not allowed.',
  ),
  customerName: z.string().trim().min(1).max(160),
  customerPhone: z.string().trim().min(7).max(32),
  streetAddress: z.string().trim().min(1).max(500),
  city: z.string().trim().min(1).max(120),
  province: z.string().trim().min(1).max(120),
});

function invalidRequest(res, message) {
  return res.status(400).json({ message });
}

function parsePagination(req, res) {
  const parsed = paginationSchema.safeParse(req.query);
  if (!parsed.success) {
    invalidRequest(res, 'Search, category, or pagination values are invalid.');
    return null;
  }
  return parsed.data;
}

router.get('/products', authenticateOptionalUser, async (req, res) => {
  const options = parsePagination(req, res);
  if (!options) return;
  res.json(await storeService.getProducts(req.supabase, options));
});

router.get('/categories', authenticateOptionalUser, async (req, res) => {
  res.json(await storeService.getCategories(req.supabase));
});

router.get('/products/:id', authenticateOptionalUser, async (req, res) => {
  const parsedId = productIdSchema.safeParse(req.params.id);
  if (!parsedId.success) return res.status(404).json({ message: 'Product not found.' });

  const product = await storeService.getProduct(req.supabase, parsedId.data);
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  res.json(product);
});

router.post('/orders', authenticateUser, requireVerifiedEmail, async (req, res) => {
  const parsed = checkoutSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return invalidRequest(res, 'Enter valid checkout items and delivery details.');
  }

  const order = await storeService.createOrder(req.supabase, parsed.data);
  res.status(201).json(order);
});

router.get('/orders', authenticateUser, async (req, res) => {
  res.json(await storeService.getOrderHistory(req.supabase));
});

router.get('/admin/products', authenticateUser, requireStoreAdmin, async (req, res) => {
  const options = parsePagination(req, res);
  if (!options) return;
  res.json(await storeService.getAdminProducts(req.supabase, options));
});

router.get('/admin/orders', authenticateUser, requireStoreAdmin, async (req, res) => {
  const parsed = adminOrdersQuerySchema.safeParse(req.query);
  if (!parsed.success) return invalidRequest(res, 'Order filters or pagination values are invalid.');

  res.json(await storeService.getAdminOrders(req.supabase, parsed.data));
});

router.get('/admin/orders/:id', authenticateUser, requireStoreAdmin, async (req, res) => {
  const parsedId = productIdSchema.safeParse(req.params.id);
  if (!parsedId.success) return res.status(404).json({ message: 'Order not found.' });

  const order = await storeService.getAdminOrder(req.supabase, parsedId.data);
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  res.json(order);
});

router.patch('/admin/orders/:id/status', authenticateUser, requireStoreAdmin, async (req, res) => {
  const parsedId = productIdSchema.safeParse(req.params.id);
  if (!parsedId.success) return res.status(404).json({ message: 'Order not found.' });

  const parsed = orderStatusSchema.safeParse(req.body || {});
  if (!parsed.success) return invalidRequest(res, 'Choose a valid order status.');

  res.json(await storeService.updateAdminOrderStatus(
    req.supabase,
    parsedId.data,
    parsed.data.status,
  ));
});

router.post('/admin/products', authenticateUser, requireStoreAdmin, async (req, res) => {
  const parsed = productSchema.safeParse(req.body || {});
  if (!parsed.success) return invalidRequest(res, 'Enter valid product details.');

  const product = await storeService.createProduct(req.supabase, parsed.data);
  res.status(201).json(product);
});

router.put('/admin/products/:id', authenticateUser, requireStoreAdmin, async (req, res) => {
  const parsedId = productIdSchema.safeParse(req.params.id);
  if (!parsedId.success) return res.status(404).json({ message: 'Product not found.' });

  const parsed = productSchema.safeParse(req.body || {});
  if (!parsed.success) return invalidRequest(res, 'Enter valid product details.');

  const product = await storeService.updateProduct(req.supabase, parsedId.data, parsed.data);
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  res.json(product);
});

router.delete('/admin/products/:id', authenticateUser, requireStoreAdmin, async (req, res) => {
  const parsedId = productIdSchema.safeParse(req.params.id);
  if (!parsedId.success) return res.status(404).json({ message: 'Product not found.' });

  const deactivated = await storeService.deactivateProduct(req.supabase, parsedId.data);
  if (!deactivated) return res.status(404).json({ message: 'Product not found.' });
  res.status(204).end();
});

module.exports = router;
