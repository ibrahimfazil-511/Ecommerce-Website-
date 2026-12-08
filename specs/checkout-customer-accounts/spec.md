# Verified Customer Accounts at Checkout

**Status:** Approved; implementation complete, validation passed

## Purpose

Require customer identity verification for checkout so each new customer
creates an account using their email and password, and orders are saved to
that verified account. Preserve the existing single nominated store admin,
product/order dashboard, backend, and RTK Query architecture.

This specification supplements the approved e-commerce and admin
order-management specifications. It supersedes guest checkout for new orders
and optional unauthenticated order creation. Existing accounts and order
history remain.

## Approved Scope Decisions

1. There is one nominated store administrator. Only this allowlisted account
   receives trusted `app_metadata.store_role = 'admin'`; customers cannot
   assign or change this role.
2. Visitors can browse products and keep a guest cart.
3. Before placing an order, a new customer creates an account at checkout with
   email and password, then verifies their email using Supabase email
   confirmation. The customer signs in after verification and completes
   checkout. The cart persists; delivery details are entered at the final
   authenticated checkout and are not saved to browser storage.
4. Existing customers keep the current email/password sign-in and can sign in
   before checkout.
5. Orders are created only for an authenticated, verified customer. New orders
   derive `user_id` and email from the verified Supabase session, never from
   client-submitted ownership data.
6. Customers can view only their own account order history. Existing guest
   orders, if any, remain unclaimable by customers and visible only to the
   admin dashboard.
7. Admin Products and Orders dashboard behavior remains as specified in
   `specs/admin-order-management/spec.md`.

## Database/API Changes

- Add a nullable `customer_email` snapshot to existing orders without deleting
  or rewriting existing rows. New order email is derived from the verified
  session JWT.
- Update the checkout RPC to reject requests without `auth.uid()` and a
  confirmed email on the matching `auth.users` account, store that
  authenticated owner/email, and preserve its
  server-calculated price, atomic stock decrement, and COD behavior.
- Revoke checkout RPC execution from `anon`; permit only `authenticated`.
- Require authentication at `POST /store/orders`; reject guest checkout.
- Preserve `GET /store/orders` with RLS so authenticated customers read only
  their own records.
- Keep admin order reads and status updates protected by the trusted admin
  claim and existing admin management RPC.

## Security Requirements

- Email verification is required before an account can place an order.
- Never create or link an order based only on a user-typed email address.
- Never accept `user_id`, `customer_email`, price, total, or admin role from the
  browser as trusted input.
- Do not store checkout address/contact details in localStorage or session
  storage to resume an unverified checkout.
- Keep `service_role` credentials server-side only.
- Do not delete existing customer orders or product data in this migration.

## Acceptance Criteria

1. A visitor can browse and add products to a persistent guest cart but cannot
   submit an order before signing in.
2. A new customer can create an email/password account, verify the email, sign
   in, and then place a COD order.
3. The created order stores the authenticated `user_id` and email snapshot
   obtained from the session; spoofed request fields cannot change ownership.
4. A customer sees only their own orders/status history.
5. The single nominated admin can continue managing products and orders.
6. Existing user accounts and historic orders are preserved.
7. Backend and Storefront focused tests, lint, and build pass.
8. Database migration is supplied for review but not applied by the assistant.

## Out of Scope

- Guest order creation or later guest-order claiming.
- Social login, phone OTP, password reset redesign, or multi-factor auth.
- Additional administrators, roles, or customer profile/address management.
- Automatic role assignment based on customer signup or email address.

## Approval Gate

The specification and matching implementation plan were approved before
implementation. The owner must configure Supabase email confirmation and
nominate the single admin account.
