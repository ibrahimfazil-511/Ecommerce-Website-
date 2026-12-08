-- Require a verified Supabase account for new COD orders.
-- Adds an email snapshot and replaces the checkout RPC without deleting
-- existing orders or products. Apply manually after reviewing the schema.
begin;

do $preflight$
begin
  if pg_catalog.to_regclass('public.orders') is null
    or pg_catalog.to_regclass('public.order_items') is null
    or pg_catalog.to_regclass('public.products') is null
  then
    raise exception 'Expected products, orders, and order_items tables; apply the e-commerce schema first.';
  end if;

  if pg_catalog.to_regprocedure('public.place_store_order(jsonb,text,text,text,text,text)') is null then
    raise exception 'Expected place_store_order RPC was not found; inspect the current checkout schema.';
  end if;
end;
$preflight$;

alter table public.orders
  add column if not exists customer_email text;

create or replace function public.place_store_order(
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
  v_user_email text;
  v_email_confirmed_at timestamptz;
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
  if v_user_id is null then
    raise exception using errcode = 'P0001', message = 'STORE_AUTH_REQUIRED';
  end if;

  select auth_user.email, auth_user.email_confirmed_at
    into v_user_email, v_email_confirmed_at
    from auth.users as auth_user
    where auth_user.id = v_user_id;

  if not found or v_email_confirmed_at is null or v_user_email is null then
    raise exception using errcode = 'P0001', message = 'STORE_EMAIL_NOT_VERIFIED';
  end if;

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
    customer_email,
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
    v_user_email,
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

revoke all on function public.place_store_order(jsonb, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.place_store_order(jsonb, text, text, text, text, text)
  to authenticated;

commit;
