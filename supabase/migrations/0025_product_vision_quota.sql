-- Egen dygnskvot för produktläsning (product-vision), skild från receptimporten.
create table if not exists product_vision_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  calls int not null default 0,
  primary key (user_id, day)
);
alter table product_vision_usage enable row level security;
revoke all on product_vision_usage from anon, authenticated;

create or replace function consume_product_vision_quota(max_per_day int default 30) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  n int;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  insert into public.product_vision_usage as r (user_id, day, calls)
    values (uid, (now() at time zone 'utc')::date, 1)
    on conflict (user_id, day) do update set calls = r.calls + 1
      where r.calls < max_per_day
    returning r.calls into n;
  return n is not null and n <= max_per_day;
end $$;
revoke execute on function consume_product_vision_quota(int) from public, anon;
grant execute on function consume_product_vision_quota(int) to authenticated;
