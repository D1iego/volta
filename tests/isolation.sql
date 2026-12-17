begin;
insert into auth.users (id) values
('e393d395-f4df-4920-86ae-4244cafe0421'),
('e393d395-f4df-4920-86ae-4244cafe0422');
set local role authenticated;
set local request.jwt.claim.sub = 'e393d395-f4df-4920-86ae-4244cafe0421';
insert into public.demo_orders(id,pickup,items)
values(gen_random_uuid(),'San Isidro','{"airpods-max":2}');
do $$
begin
 if (select count(*) from public.demo_orders where items->0->>'price' = '2199') <> 1 then
   raise exception 'Price or ownership mismatch';
 end if;
 begin
   insert into public.demo_orders(id,pickup,items)
   values(gen_random_uuid(),'San Isidro','{"airpods-max":11}');
   raise exception 'Accepted invalid quantity';
 exception when raise_exception then
   if sqlerrm <> 'Invalid product or quantity' then raise; end if;
 end;
end $$;
set local request.jwt.claim.sub = 'e393d395-f4df-4920-86ae-4244cafe0422';
select count(*) as other_users_orders_visible,
has_table_privilege('anon','public.demo_orders','select') as guest_read,
has_column_privilege('authenticated','public.demo_orders','user_id','insert') as can_assign_owner
from public.demo_orders;
rollback;
