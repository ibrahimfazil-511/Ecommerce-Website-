# Admin Order Management

**Status:** Implemented locally; database migration not applied

## Purpose

Extend the existing e-commerce Storefront so allowlisted administrators can
review and manage customer COD orders, while customers can create accounts and
see only their own order history. Preserve the existing product administration,
checkout, backend, and RTK Query architecture.

## Existing Behavior to Preserve

- Customers can sign up/sign in with Supabase email/password.
- Signed-in customers can view their own orders; guest orders cannot be looked
  up later.
- Products can be created, edited, and soft-deactivated through the existing
  admin product screen and backend APIs.
- Order checkout calculates prices server-side and decrements stock
  transactionally.
- Admin authorization uses trusted server-managed
  `app_metadata.store_role = 'admin'`; frontend visibility is not authorization.
- Backend remains CommonJS Express; Storefront remains JavaScript/JSX React
  with Redux Toolkit and RTK Query.

## Approved Scope Requested

1. Add an Admin Dashboard section in the existing Storefront with navigation
   between product management and order management. No separate app is created.
2. Admins can list and inspect orders, including customer contact/delivery
   details and purchased item snapshots.
3. Admins can filter orders by status and change order status through the
   backend. Admin can only see order details after backend token verification
   and admin-role authorization.
4. Status lifecycle:
   - New checkout orders start as `placed`.
   - `placed` may transition to `processing` or `cancelled`.
   - `processing` may transition to `shipped` or `cancelled`.
   - `shipped` may transition to `delivered`.
   - `delivered` and `cancelled` are terminal.
5. Cancelling an order while it is `placed` or `processing` restores the
   purchased quantities to stock exactly once, atomically with the status
   change. A shipped/delivered order cannot be cancelled by this feature.
6. Customer order history continues to show only the authenticated customer's
   own account orders and updated statuses. Guest orders remain unqueryable.
7. Existing product CRUD remains available. Product deactivation remains
   soft-delete to preserve order snapshots.
8. Use RTK Query for admin order list/detail/status mutations and invalidate
   relevant order and product data after status updates.

## Security and Data Requirements

- Add admin-only backend endpoints for order list/detail/status changes.
- Never trust a client-supplied user ID, price, total, or admin claim.
- Keep order reads for customers owner-scoped by RLS. Add a narrowly scoped
  admin read policy using only `auth.jwt()->'app_metadata'->>'store_role'`.
- Do not grant direct browser UPDATE/DELETE access to orders or order items.
- Perform status transitions through a restricted Postgres RPC that verifies
  the trusted admin claim, locks the order row, validates the transition, and
  restores stock exactly once when cancellation is allowed.
- Keep the order status update and stock restoration in the same transaction.
- Do not expose service-role credentials to the Storefront.
- Do not reveal guest order lookup or customer data to unauthenticated users.

## API Contract Proposal

- `GET /store/admin/orders?status=&limit=&offset=`: admin-only paginated order
  summaries, including guest orders.
- `GET /store/admin/orders/:id`: admin-only order details and item snapshots.
- `PATCH /store/admin/orders/:id/status`: admin-only request body
  `{ "status": "processing" }`; backend validates allowed transition and calls
  the restricted database RPC.
- `GET /store/orders`: remains authenticated and returns only the caller's own
  orders, now including current status.

## Database Change Proposal

Prepare, but do not execute, a new additive migration for the existing
e-commerce schema. It will expand allowed order statuses, add admin-only
order/order-item reads, and define a restricted status-transition RPC. It must
not drop customer orders or product data. Existing workspace tables are
unrelated and must not be changed.

The migration must fail clearly if the expected e-commerce schema or old
status constraint is not present; do not use `CASCADE`, truncate data, or
rewrite the existing reset migration.

## Acceptance Criteria

1. Allowlisted admins can list and inspect orders from the Storefront dashboard.
2. Admins can update only valid order-status transitions.
3. Cancelling a placed/processing order atomically restores stock once; repeated
   cancellation or cancellation after shipment cannot restore stock again.
4. Normal users and unauthenticated callers cannot access admin order APIs or
   admin-only order data.
5. A customer sees only their own orders and sees an updated status after the
   status changes.
6. Existing signup/login, own-order history, product management, checkout, and
   inventory behavior remain intact.
7. Backend and Storefront focused tests, lint, and production build pass.
8. No migration is applied by the assistant; live database behavior is reported
   unverified until the user applies and tests the reviewed SQL.

## Out of Scope

- Customer-management screens or access to other customer profiles.
- Refunds, payment-provider integrations, shipment-provider integrations, or
  delivery tracking numbers.
- Editing order line items, customer addresses, prices, or totals after
  checkout.
- Hard-deleting orders or products.
- Sales analytics/revenue dashboard beyond order counts/listing.

## Approval Gate

This specification and a matching implementation plan require explicit human
approval before code or migration changes begin. The proposed status lifecycle,
admin data access, and cancellation stock-restoration behavior must be reviewed.
