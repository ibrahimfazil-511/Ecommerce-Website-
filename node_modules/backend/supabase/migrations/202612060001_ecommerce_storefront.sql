-- Supabase SQL Editor / migration script for the approved e-commerce schema.
-- DESTRUCTIVE RESET: permanently deletes all rows from:
-- public.tasks, public.contacts, public.settings, public.order_items,
-- public.orders, and public.products, then recreates the e-commerce schema.
-- Also removes legacy place_order, track_order, and place_order_atomic_v2 RPCs
-- that depend on the old public.orders row type.
-- This script does not use CASCADE or drop unrelated objects. If another
-- object depends on a listed table, the transaction fails and rolls back.
-- Back up any data you need before running this in Supabase SQL Editor.
begin;

drop function if exists public.place_store_order(jsonb, text, text, text, text, text);
drop function if exists public.place_order(text, text, numeric, jsonb, text);
drop function if exists public.track_order(text, text);
drop function if exists public.place_order_atomic_v2(text, text, numeric, jsonb, text);
drop table if exists public.order_items;
drop table if exists public.orders;
drop table if exists public.products;
drop table if exists public.contacts;
drop table if exists public.tasks;
drop table if exists public.settings;

create table public.products (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  category text not null check (char_length(btrim(category)) between 1 and 80),
  price_paisa bigint not null check (price_paisa between 0 and 1000000000000),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  image_path text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_active_category_idx
  on public.products (category, id)
  where is_active;

alter table public.products enable row level security;
revoke all on public.products from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update on public.products to authenticated;

create policy store_products_read_active_or_admin
  on public.products
  for select
  to anon, authenticated
  using (
    is_active
    or (select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin'
  );

create policy store_products_admin_insert
  on public.products
  for insert
  to authenticated
  with check ((select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin');

create policy store_products_admin_update
  on public.products
  for update
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin');

create table public.orders (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  customer_name text not null check (char_length(btrim(customer_name)) between 1 and 160),
  customer_phone text not null check (char_length(btrim(customer_phone)) between 7 and 32),
  street_address text not null check (char_length(btrim(street_address)) between 1 and 500),
  city text not null check (char_length(btrim(city)) between 1 and 120),
  province text not null check (char_length(btrim(province)) between 1 and 120),
  subtotal_paisa bigint not null check (subtotal_paisa >= 0),
  delivery_fee_paisa bigint not null default 50000 check (delivery_fee_paisa = 50000),
  total_paisa bigint not null check (total_paisa = subtotal_paisa + delivery_fee_paisa),
  payment_method text not null default 'cod' check (payment_method = 'cod'),
  status text not null default 'placed' check (status = 'placed'),
  created_at timestamptz not null default now()
);

create index orders_user_created_idx on public.orders (user_id, created_at desc);

create table public.order_items (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  product_name text not null,
  unit_price_paisa bigint not null check (unit_price_paisa >= 0),
  quantity integer not null check (quantity between 1 and 99),
  line_total_paisa bigint not null
    check (line_total_paisa = unit_price_paisa * quantity)
);

create index order_items_order_idx on public.order_items (order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on public.orders, public.order_items from anon, authenticated;
grant select on public.orders, public.order_items to authenticated;

create policy store_orders_read_own
  on public.orders
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy store_order_items_read_own
  on public.order_items
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.orders
      where public.orders.id = order_items.order_id
        and public.orders.user_id = (select auth.uid())
    )
  );

create function public.place_store_order(
  p_items jsonb,
  p_customer_name text,
  p_customer_phone text,
  p_street_address text,
  p_city text,
  p_province text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_order_id uuid := pg_catalog.gen_random_uuid();
  v_user_id uuid := auth.uid();
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_product public.products%rowtype;
  v_product_name text;
  v_unit_price_paisa bigint;
  v_subtotal_paisa bigint := 0;
  v_delivery_fee_paisa bigint := 50000;
  v_item_count integer;
  v_seen_product_ids uuid[] := array[]::uuid[];
begin
  if pg_catalog.jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using errcode = 'P0001', message = 'STORE_INVALID_ORDER';
  end if;

  select pg_catalog.count(*)::integer
    into v_item_count
    from pg_catalog.jsonb_array_elements(p_items);

  if v_item_count < 1 or v_item_count > 50 then
    raise exception using errcode = 'P0001', message = 'STORE_INVALID_ORDER';
  end if;

  if p_customer_name is null or pg_catalog.char_length(pg_catalog.btrim(p_customer_name)) not between 1 and 160
    or p_customer_phone is null or pg_catalog.char_length(pg_catalog.btrim(p_customer_phone)) not between 7 and 32
    or p_street_address is null or pg_catalog.char_length(pg_catalog.btrim(p_street_address)) not between 1 and 500
    or p_city is null or pg_catalog.char_length(pg_catalog.btrim(p_city)) not between 1 and 120
    or p_province is null or pg_catalog.char_length(pg_catalog.btrim(p_province)) not between 1 and 120
  then
    raise exception using errcode = 'P0001', message = 'STORE_INVALID_ORDER';
  end if;

  for v_item in
    select item.value
    from pg_catalog.jsonb_array_elements(p_items) as item(value)
    order by item.value ->> 'productId'
  loop
    if pg_catalog.jsonb_typeof(v_item -> 'productId') is distinct from 'string'
      or (v_item ->> 'productId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or pg_catalog.jsonb_typeof(v_item -> 'quantity') is distinct from 'number'
      or (v_item ->> 'quantity') !~ '^[1-9][0-9]{0,1}$'
    then
      raise exception using errcode = 'P0001', message = 'STORE_INVALID_ORDER';
    end if;

    v_product_id := (v_item ->> 'productId')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;

    if v_product_id = any(v_seen_product_ids) then
      raise exception using errcode = 'P0001', message = 'STORE_INVALID_ORDER';
    end if;
    v_seen_product_ids := pg_catalog.array_append(v_seen_product_ids, v_product_id);

    select product.*
      into v_product
      from public.products as product
      where product.id = v_product_id
        and product.is_active
      for update;

    if not found then
      raise exception using errcode = 'P0001', message = 'STORE_PRODUCT_UNAVAILABLE';
    end if;

    if v_product.stock_quantity < v_quantity then
      raise exception using errcode = 'P0001', message = 'STORE_STOCK_UNAVAILABLE';
    end if;

    v_subtotal_paisa := v_subtotal_paisa + (v_product.price_paisa * v_quantity);

    update public.products
      set stock_quantity = stock_quantity - v_quantity,
          updated_at = pg_catalog.now()
      where id = v_product_id;
  end loop;

  insert into public.orders (
    id,
    user_id,
    customer_name,
    customer_phone,
    street_address,
    city,
    province,
    subtotal_paisa,
    delivery_fee_paisa,
    total_paisa
  )
  values (
    v_order_id,
    v_user_id,
    pg_catalog.btrim(p_customer_name),
    pg_catalog.btrim(p_customer_phone),
    pg_catalog.btrim(p_street_address),
    pg_catalog.btrim(p_city),
    pg_catalog.btrim(p_province),
    v_subtotal_paisa,
    v_delivery_fee_paisa,
    v_subtotal_paisa + v_delivery_fee_paisa
  );

  for v_item in
    select item.value
    from pg_catalog.jsonb_array_elements(p_items) as item(value)
    order by item.value ->> 'productId'
  loop
    v_product_id := (v_item ->> 'productId')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;

    select product.name, product.price_paisa
      into v_product_name, v_unit_price_paisa
      from public.products as product
      where product.id = v_product_id;

    insert into public.order_items (
      order_id,
      product_id,
      product_name,
      unit_price_paisa,
      quantity,
      line_total_paisa
    )
    values (
      v_order_id,
      v_product_id,
      v_product_name,
      v_unit_price_paisa,
      v_quantity,
      v_unit_price_paisa * v_quantity
    );
  end loop;

  return pg_catalog.jsonb_build_object(
    'orderId', v_order_id,
    'status', 'placed',
    'subtotalPaisa', v_subtotal_paisa,
    'deliveryFeePaisa', v_delivery_fee_paisa,
    'totalPaisa', v_subtotal_paisa + v_delivery_fee_paisa,
    'currency', 'PKR'
  );
end;
$function$;

revoke all on function public.place_store_order(jsonb, text, text, text, text, text) from public;
grant execute on function public.place_store_order(jsonb, text, text, text, text, text)
  to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

do $bucket_check$
begin
  if not exists (
    select 1
    from storage.buckets
    where id = 'product-images'
      and public
      and file_size_limit = 5242880
      and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
  ) then
    raise exception 'The product-images bucket exists with incompatible public or upload settings.';
  end if;
end;
$bucket_check$;

drop policy if exists store_product_images_public_read on storage.objects;
create policy store_product_images_public_read
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists store_product_images_admin_insert on storage.objects;
create policy store_product_images_admin_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'product-images'
    and (select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin'
  );

drop policy if exists store_product_images_admin_update on storage.objects;
create policy store_product_images_admin_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'product-images'
    and (select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin'
  )
  with check (
    bucket_id = 'product-images'
    and (select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin'
  );

drop policy if exists store_product_images_admin_delete on storage.objects;
create policy store_product_images_admin_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'product-images'
    and (select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin'
  );

commit;
