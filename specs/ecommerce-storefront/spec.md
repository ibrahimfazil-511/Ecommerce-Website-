# E-commerce Storefront Specification

**Status:** Approved for implementation

## Purpose

Create a separate, independently runnable storefront in this repository. It
will use the existing Express backend and Supabase project while leaving the
current workspace app and its APIs unchanged.

## Approved Scope Decisions

- Add a separate JavaScript/JSX React + Vite app in `Storefront/`.
- Use Redux Toolkit and RTK Query for frontend API state and REST calls.
- Provide public product browsing, product details, search, and category
  filtering.
- Provide a guest cart persisted in browser local storage.
- Support guest checkout and optional customer accounts.
- Use cash on delivery only, PKR pricing, and a flat PKR 500 delivery charge.
- Deliver within Pakistan and collect customer name, phone, full address, city,
  and province.
- Track stock quantity and prevent orders exceeding available stock.
- Guests see an order confirmation only. Signed-in customers can see only
  orders associated with their account; guest orders are not claimable or
  visible later in this phase.
- Support product administration, but only for explicitly allowlisted admins.
- Store product images in Supabase Storage.

## Proposed Security and Data Design

The following implementation details are proposals for approval with this
specification and plan:

- Mark trusted store administrators with server-managed Supabase
  `app_metadata.store_role = 'admin'`. Customers cannot grant themselves this
  claim. The backend and RLS policies both enforce it.
- Keep public product reads limited to active products. Only store admins may
  create, update, or deactivate products.
- Use a public-read `product-images` bucket so storefront images can load
  without sign-in. Storage write, update, and delete policies allow only
  allowlisted admins.
- Use `products`, `orders`, and `order_items` tables. Product prices and order
  totals are integer paisa values; the API formats them as PKR.
- Derive a signed-in order's `user_id` from the verified Supabase session.
  Guest orders have no user owner and cannot be queried by guest clients.
- Do not accept client-supplied prices, totals, ownership IDs, order status, or
  admin claims.
- Create orders through a narrow transactional Postgres RPC. It validates
  active products and quantities, calculates prices and the fixed delivery
  charge server-side, decrements stock atomically, and creates the order and
  item snapshots together. Proposed implementation is a narrowly scoped
  `SECURITY DEFINER` function with a fixed search path, fully qualified table
  names, strict input validation, and execute permission only for `anon` and
  `authenticated`. Browser roles receive no direct order/order-item write
  privileges. The function must not expose order reads or use a `service_role`
  key.
- Use soft deactivation for product deletion so historical order item snapshots
  remain intact.

## User-Facing Behavior

### Storefront

- Visitors can browse active products, search by product name, filter by
  category, and view product details.
- Product prices display in PKR. Product cards and details use public
  Supabase Storage image URLs.
- The cart survives page reloads in the same browser. Cart contents are not
  synchronized across devices or accounts.
- Checkout collects customer name, phone, full address, city, and province.
- Checkout uses cash on delivery. The server calculates the subtotal from
  current database prices, adds PKR 500 delivery, and confirms the final total.
- The order confirmation contains a non-editable order reference and summary.
  There is no guest order lookup endpoint.
- Customers may sign up or sign in with the existing Supabase email/password
  method. Signed-in customers can view their own account orders. Orders placed
  as guests remain guest orders.

### Admin

- Admin product screens are available only to allowlisted store administrators.
- Admins can create and edit products, set price/category/stock, upload an
  image, activate a product, or deactivate it.
- Admin authorization is enforced by backend middleware and database/storage
  policies, not by frontend visibility alone.
- This phase does not include order administration or fulfillment status
  changes; created orders have status `placed`.

## Proposed Data Model

- `products`: UUID ID, name, description, category, `price_paisa`, integer
  `stock_quantity`, nullable storage image path, active flag, and timestamps.
- `orders`: UUID ID, nullable `user_id`, shipping contact/address fields,
  `subtotal_paisa`, `delivery_fee_paisa`, `total_paisa`, `payment_method`
  (`cod`), status (`placed`), and creation timestamp.
- `order_items`: order reference, product reference, quantity, and snapshots of
  product name and unit price at purchase time.
- Order history is readable only by the owning authenticated user. Guest orders
  have no read/update/delete policy.
- All tables use RLS. Direct client writes are not granted where the
  transactional order RPC is the only supported write path.

## API Contract

- `GET /store/products?search=&category=&limit=&offset=`: public active
  products only.
- `GET /store/categories`: categories used by active products.
- `GET /store/products/:id`: public active product; inactive or missing
  products return `404`.
- `GET /store/admin/products`: admin-only list including inactive products.
- `POST /store/admin/products`: admin-only product creation.
- `PUT /store/admin/products/:id`: admin-only product update.
- `DELETE /store/admin/products/:id`: admin-only soft deactivation.
- `POST /store/orders`: guest or authenticated checkout. Request contains
  product IDs, quantities, and shipping fields only. An invalid supplied
  bearer token is rejected rather than downgraded to guest access.
- `GET /store/orders`: authenticated only; returns only the caller's orders and
  item snapshots. There is no order-by-ID endpoint for guest access.
- The storefront uses RTK Query for these REST contracts. Image upload uses the
  Supabase Storage client with Storage RLS.

## Acceptance Criteria

1. The separate Storefront app starts, builds, and lints independently.
2. Existing `Frontend/` workspace behavior and Backend workspace routes remain
   unchanged.
3. Product browsing exposes active products only; search and category filters
   work through RTK Query.
4. Cart state survives reloads in the same browser without exposing secrets.
5. Guest checkout creates a COD order with a server-calculated price, PKR 500
   delivery fee, and atomic stock decrement.
6. Insufficient stock, inactive products, invalid quantities, or invalid
   address data fail safely without partial orders or stock changes.
7. Guest clients cannot read or retrieve saved orders. Authenticated customers
   can read only their own order history.
8. Non-admin users cannot create, edit, or deactivate products or upload,
   replace, or delete product images, even by calling APIs directly.
9. Admin RLS checks use only trusted server-managed Supabase metadata.
10. Tests cover validation, price integrity, stock concurrency, order ownership,
    admin authorization, RLS behavior, and safe failures.
11. No `service_role` credential or other secret is exposed to the browser.

## Out of Scope

- Online payments, refunds, coupons, tax calculations, delivery integrations,
  reviews, wishlists, and multi-currency.
- Guest order history, guest order lookup/claim, and customer account
  synchronization of carts.
- Admin order management, cancellations, and fulfillment status updates.
- Changes to the existing workspace dashboard, tasks, contacts, settings, or
  their database tables and policies.
- Applying migrations or configuring live Supabase Auth/Storage before
  approval.

## Approval Gate

This specification and its implementation plan require explicit human
approval. No storefront code, new tables, policies, storage buckets, or
functions may be created or applied before that approval.
