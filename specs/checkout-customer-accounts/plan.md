# Verified Customer Accounts at Checkout Plan

**Status:** Approved; implementation complete, validation passed

## Gate 1: Specification Approval

Review `spec.md`, especially:

- New orders require verified customer accounts; no guest checkout.
- New accounts are created with email/password at checkout and must verify
  email before the customer signs in and places the order.
- Existing password accounts remain usable.
- Customer ownership and email are derived from the verified session.
- Existing guest orders, if any, remain admin-only and are not auto-claimed.
- Only the one nominated account is given the trusted admin role.

## Gate 2: Plan Approval

Both approval gates were completed before implementation began.

## Implementation Sequence

1. Inspect the current checkout form, Supabase auth listener, backend order
   route, RPC SQL, and relevant tests.
2. Update the Storefront checkout flow to require sign-in, offer email/password
   account creation for new customers, explain the email verification step,
   preserve cart contents, and avoid persisting delivery PII.
3. Keep the existing password sign-in flow for registered customers.
4. Require `authenticateUser` on `POST /store/orders` and continue validating
   only item IDs/quantities and shipping details.
5. Prepare an additive migration that adds nullable `customer_email`, replaces
   the checkout function to require `auth.uid()` and derive email/owner from
   the matching verified `auth.users` row, and restricts function execution
   to `authenticated`. Preserve existing orders and products; do not apply the
   migration.
6. Extend backend and Storefront tests for unauthenticated checkout rejection,
   ownership/email integrity, existing customer history, and signup/checkout
   behavior.
7. Run Backend lint/tests and Storefront lint/tests/build.
8. Document required Supabase email-confirmation settings and the one-time
   server-side admin allowlisting procedure.

## Stop Conditions

- Email verification is disabled or cannot be required before order creation.
- A new order could be created without verified account ownership.
- A migration would require dropping existing order/product data.
- The single admin role could be assigned by customers or the Storefront.
- Either approval gate is incomplete.
