-- Medlemskapskontroll. security definer så att den kan läsa household_members utan RLS-rekursion.
create function is_member(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.household_members
    where household_id = hid and user_id = auth.uid()
  );
$$;
revoke execute on function is_member(uuid) from public, anon;
grant execute on function is_member(uuid) to authenticated;

alter table households        enable row level security;
alter table household_members enable row level security;
alter table places            enable row level security;
alter table items             enable row level security;
alter table staples           enable row level security;
alter table shopping_items    enable row level security;
alter table scan_events       enable row level security;

-- households / household_members: bara läsning för medlemmar.
-- Inga insert/update/delete-policies => klienten kan inte skriva direkt (sker via RPC).
create policy households_select on households
  for select to authenticated using (is_member(id));
create policy members_select on household_members
  for select to authenticated using (is_member(household_id));

-- Övriga tabeller: full åtkomst för medlemmar
create policy places_all on places
  for all to authenticated using (is_member(household_id)) with check (is_member(household_id));
create policy items_all on items
  for all to authenticated using (is_member(household_id)) with check (is_member(household_id));
create policy staples_all on staples
  for all to authenticated using (is_member(household_id)) with check (is_member(household_id));
create policy shopping_items_all on shopping_items
  for all to authenticated using (is_member(household_id)) with check (is_member(household_id));
create policy scan_events_all on scan_events
  for all to authenticated using (is_member(household_id)) with check (is_member(household_id));

-- Extra säkerhetsbälte: anon får inget alls
revoke all on households, household_members, places, items, staples, shopping_items, scan_events from anon;
