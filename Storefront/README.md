# Goodform Storefront

Independent React/Vite storefront for product browsing, a browser-persisted
cart, verified-account COD checkout, customer order history, and allowlisted
product administration. The UI uses Redux Toolkit and RTK Query; the Express
API and Supabase RLS remain the authorization boundary.

## Local setup

1. Copy `.env.example` to `.env.local` and set the Supabase project URL and
   publishable key. Never put a `service_role` key in this app.
2. Ensure the backend `.env` has `PORT=3000`, its Supabase URL, and its
   publishable key, then start it from `Backend/` with `npm run dev`.
   The API is available at `http://localhost:3000`.
3. From `Storefront/`, run `npm install`, `npm run dev`, `npm run lint`,
   `npm test`, or `npm run build`.
   The storefront uses port 5173; the backend explicitly allows that origin.
4. Apply the reviewed e-commerce schema SQL only if its tables do not already
   exist. For an existing schema, apply
   `Backend/supabase/migrations/202612080001_admin_order_management.sql` only
   if it has not already been applied, then review and apply
   `Backend/supabase/migrations/202612090001_verified_customer_checkout.sql`.
   These migrations preserve existing order/product rows; this repository
   change does not apply them.
5. Enable Supabase email confirmation. New customers create an email/password
   account during checkout, verify their email, sign in, and then complete the
   order. Existing guest orders cannot be claimed; new guest checkout is not
   supported.
6. To grant admin access, first verify the nominated user's email and copy the
   user's UUID from Supabase Authentication > Users. Temporarily add
   `SUPABASE_SERVICE_ROLE_KEY` to `Backend/.env` (never to the Storefront or
   source control), then run from `Backend/`:
   `npm run grant:admin -- "USER_UUID"`. Confirm the displayed account by
   typing `GRANT`, then remove the service-role key from `.env` if it is not
   otherwise needed. Sign out and back in on the Storefront. Grant this role
   only to the one nominated account; customers cannot grant themselves
   `app_metadata` roles.

The base schema migration creates the public-read `product-images` bucket and
its RLS policies. Orders use a server-calculated transactional RPC; historical
guest orders have no customer lookup endpoint, and account history is
available only to the signed-in owner. Email/password account creation
requires the Supabase project's email confirmation and redirect settings.
