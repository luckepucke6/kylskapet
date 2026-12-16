-- Lägg products i realtime-publikationen så märken delas mellan enheter (idempotent).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'products'
  ) then
    alter publication supabase_realtime add table public.products;
  end if;
end $$;

-- Så att DELETE-händelser når filtrerade prenumerationer (household_id=eq.).
alter table public.products replica identity full;
