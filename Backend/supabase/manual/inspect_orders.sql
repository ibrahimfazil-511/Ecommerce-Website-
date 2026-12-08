-- Read-only preflight for the existing public.orders relation.
-- These queries return schema and metadata only, not customer records.

select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name = 'orders'
order by ordinal_position;

select conrelid::regclass as table_name,
       conname,
       pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = to_regclass('public.orders')
   or confrelid = to_regclass('public.orders');

select indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename = 'orders'
order by indexname;

select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename = 'orders'
order by policyname;

select count(*) as existing_orders_count
from public.orders;

select table_name, table_type
from information_schema.tables
where table_schema = 'public'
  and table_name in ('products', 'orders', 'order_items')
order by table_name;
