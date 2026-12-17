create table public.demo_orders (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  pickup text not null check (pickup in ('Miraflores', 'San Isidro')),
  items jsonb not null
);
create index demo_orders_history on public.demo_orders (user_id, created_at desc);
alter table public.demo_orders enable row level security;
revoke all on public.demo_orders from public, anon, authenticated;
grant select, insert (id, pickup, items) on public.demo_orders to authenticated;
create policy read_own on public.demo_orders for select to authenticated
  using (user_id = (select auth.uid()));
create policy insert_own on public.demo_orders for insert to authenticated
  with check (user_id = (select auth.uid()));

-- Input is a slug-to-quantity map. Only the database supplies prices and labels.
create function public.snapshot_demo_items() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  snapshot jsonb;
begin
  if jsonb_typeof(new.items) <> 'object' or new.items = '{}'::jsonb
     or octet_length(new.items::text) > 1000 then
    raise exception 'Invalid cart';
  end if;
  select jsonb_agg(jsonb_build_object(
    'slug', line.key, 'qty', line.value, 'price', catalog.price,
    'name', catalog.name, 'detail', catalog.detail) order by line.key)
  into snapshot
  from jsonb_each(new.items) as line
  join (values
    ('iphone-17-salvia-256', 'iPhone 17', 'Verde salvia · 256 GB', 3599),
    ('airpods-pro-3', 'AirPods Pro 3', 'Blanco · USB-C', 1099),
    ('apple-watch-ultra', 'Apple Watch Ultra', 'Titanio natural · 49 mm', 3299),
    ('macbook-air-13', 'MacBook Air 13″', 'Azul cielo · 16 GB RAM', 4599),
    ('airpods-max', 'AirPods Max', 'Medianoche · USB-C', 2199),
    ('homepod-mini', 'HomePod mini', 'Azul · Wi-Fi', 459),
    ('macbook-air-15', 'MacBook Air 15″', 'Medianoche · 16 GB RAM', 5599),
    ('iphone-17-lavanda-512', 'iPhone 17', 'Lavanda · 512 GB', 4299)
  ) as catalog(slug, name, detail, price) on line.key = catalog.slug
  where jsonb_typeof(line.value) = 'number' and line.value::text ~ '^([1-9]|10)$';
  if snapshot is null or jsonb_array_length(snapshot) <> (select count(*) from jsonb_object_keys(new.items)) then
    raise exception 'Invalid product or quantity';
  end if;
  new.items := snapshot;
  return new;
end;
$$;
revoke execute on function public.snapshot_demo_items() from public, anon, authenticated;
create trigger snapshot_before_insert before insert on public.demo_orders
for each row execute function public.snapshot_demo_items();
