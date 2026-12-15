-- Basvaror sparas per normaliserat varunamn i hushållets varuminne.
alter table public.item_memory add column if not exists is_staple boolean not null default false;

-- Medlemmar får bara ändra flaggan. Minnestriggern uppdaterar övriga fält.
grant update (is_staple) on public.item_memory to authenticated;

drop policy if exists item_memory_update_staple on public.item_memory;
create policy item_memory_update_staple on public.item_memory
  for update to authenticated
  using (public.is_member(household_id))
  with check (public.is_member(household_id));
