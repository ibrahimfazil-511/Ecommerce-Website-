# Goodform Storefront

Independent React/Vite storefront for product browsing, a browser-persisted
cart, verified-account COD checkout, customer order history, and allowlisted
product administration. The UI uses Redux Toolkit and RTK Query; the Express
API and Supabase RLS remain the authorization boundary.

## Local setup

1. Copy `.env.example` to `.env.local` and set the Supabase project URL and
   publishable key. Leave `VITE_API_URL` unset to use the local Vite `/api`
   proxy, or set it to `http://localhost:3000`. Never put a `service_role` key
   in this app.
2. Ensure `Backend/.env` has `PORT=3000`, `SUPABASE_URL`, and
   `SUPABASE_ANON_KEY`, then start it from `Backend/` with `npm run dev`.
   The API is available at `http://localhost:3000`.
3. From the repository root, run `npm install`, `npm run dev`,
   `npm run dev:backend`, `npm run lint`, `npm test`, or `npm run build`.
   The storefront uses port 5173 and proxies `/api` to the backend.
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

## Vercel deployment

Import the repository root as the Vercel project root. The root build command
builds the Vite app into `Storefront/dist`; the `/api` serverless function
forwards existing `/store/*` endpoints to Express.

Add these variables in Vercel Project Settings > Environment Variables:

**Required for the serverless API**

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

**Required for the browser Supabase client**

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

**Optional**

- `VITE_API_URL` — omit it to use the same-origin `/api` default. Set it only
  when the API is hosted at a different base URL.
- `SUPABASE_SERVICE_ROLE_KEY` — not required by the deployed API. Keep it
  server-side and configure it only when intentionally running the existing
  admin-grant script in a trusted environment. Never use a `VITE_` prefix.
