-- created_by får inte sättas eller ändras av klienten.
-- Bara meal_plan_entries har en klientskrivbar created_by (household_invites.created_by sätts av
-- RPC:n create_invite som security definer och tabellen saknar klienträttigheter).
-- Triggern är security invoker: auth.uid() ger den inloggade användaren (null för service role/migration).
create or replace function public.force_created_by()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- Skriv alltid över det klienten skickade
    new.created_by := auth.uid();
  else
    -- Ändring av created_by är inte möjlig
    new.created_by := old.created_by;
  end if;
  return new;
end $$;

drop trigger if exists meal_plan_entries_force_created_by on public.meal_plan_entries;
create trigger meal_plan_entries_force_created_by
  before insert or update on public.meal_plan_entries
  for each row execute function public.force_created_by();
