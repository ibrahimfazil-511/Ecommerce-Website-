-- Add admin order visibility and safe status transitions.
-- This migration preserves existing orders and product inventory.
-- Review the expected schema, then apply manually in Supabase SQL Editor.
begin;

do $preflight$
begin
  if pg_catalog.to_regclass('public.orders') is null
    or pg_catalog.to_regclass('public.order_items') is null
    or pg_catalog.to_regclass('public.products') is null
  then
    raise exception 'Expected products, orders, and order_items tables. Apply and verify the e-commerce schema first.';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_status_check'
      and contype = 'c'
  ) then
    raise exception 'Expected orders_status_check constraint was not found; inspect the orders schema before migration.';
  end if;
end;
$preflight$;

alter table public.orders drop constraint orders_status_check;
alter table public.orders
  add constraint orders_status_check
  check (status in ('placed', 'processing', 'shipped', 'delivered', 'cancelled'));

alter table public.products enable row level security;
revoke all on public.products from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update on public.products to authenticated;

drop policy if exists store_products_read_active_or_admin on public.products;
create policy store_products_read_active_or_admin
  on public.products
  for select
  to anon, authenticated
  using (
    is_active
    or (select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin'
  );

drop policy if exists store_products_admin_insert on public.products;
create policy store_products_admin_insert
  on public.products
  for insert
  to authenticated
  with check ((select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin');

drop policy if exists store_products_admin_update on public.products;
create policy store_products_admin_update
  on public.products
  for update
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin');

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
revoke all on public.orders, public.order_items from anon, authenticated;
grant select on public.orders, public.order_items to authenticated;

drop policy if exists store_orders_read_own on public.orders;
create policy store_orders_read_own
  on public.orders
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists store_orders_admin_read on public.orders;
create policy store_orders_admin_read
  on public.orders
  for select
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin');

drop policy if exists store_order_items_read_own on public.order_items;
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
    or exists (
      select 1
      from public.orders
      where public.orders.id = order_items.order_id
        and (select auth.jwt() -> 'app_metadata' ->> 'store_role') = 'admin'
    )
  );

create or replace function public.admin_update_store_order_status(
  p_order_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_order public.orders%rowtype;
  v_item record;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'store_role') is distinct from 'admin' then
    raise exception using errcode = 'P0001', message = 'STORE_ADMIN_REQUIRED';
  end if;

  if p_status is null
    or p_status not in ('placed', 'processing', 'shipped', 'delivered', 'cancelled')
  then
    raise exception using errcode = 'P0001', message = 'STORE_INVALID_ORDER_STATUS';
  end if;

  select order_row.*
    into v_order
    from public.orders as order_row
    where order_row.id = p_order_id
    for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'STORE_ORDER_NOT_FOUND';
  end if;

  if v_order.status = p_status then
    return pg_catalog.jsonb_build_object('orderId', v_order.id, 'status', v_order.status);
  end if;

  if not (
    (v_order.status = 'placed' and p_status in ('processing', 'cancelled'))
    or (v_order.status = 'processing' and p_status in ('shipped', 'cancelled'))
    or (v_order.status = 'shipped' and p_status = 'delivered')
  ) then
    raise exception using errcode = 'P0001', message = 'STORE_INVALID_STATUS_TRANSITION';
  end if;

  if p_status = 'cancelled' then
    for v_item in
      select order_item.product_id,
             pg_catalog.sum(order_item.quantity)::integer as quantity
      from public.order_items as order_item
      where order_item.order_id = p_order_id
      group by order_item.product_id
      order by order_item.product_id
    loop
      update public.products
        set stock_quantity = stock_quantity + v_item.quantity,
            updated_at = pg_catalog.now()
        where id = v_item.product_id;

      if not found then
        raise exception using errcode = 'P0001', message = 'STORE_PRODUCT_MISSING';
      end if;
    end loop;
  end if;

  update public.orders
    set status = p_status
    where id = p_order_id;

  return pg_catalog.jsonb_build_object('orderId', p_order_id, 'status', p_status);
end;
$function$;

revoke all on function public.admin_update_store_order_status(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_update_store_order_status(uuid, text) to authenticated;

commit;
