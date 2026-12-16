-- Ångra nollställning ska inte skriva över varuminnet.
-- Orsak: restore_inventory_reset (0027) sätter in de gamla raderna igen, och insert-triggern
-- items_write_item_memory (0036) skrev då minnet med den gamla varans plats/kategori/typ och
-- tid now(), även om en nyare vara med samma namn hunnit ge minnet andra värden.
-- Fix: restore sätter transaktionslokal signal kylskapet.skip_item_memory, triggern hoppar över.
-- Körs manuellt, en fil. Additiv och idempotent.

create or replace function public.items_write_item_memory() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name_norm text := public.item_memory_norm(new.name);
begin
  -- Hoppa över när restore_inventory_reset återställer varor (signal via set_config).
  if pg_catalog.current_setting('kylskapet.skip_item_memory', true) = 'on' then
    return new;
  end if;
  if v_name_norm = '' then
    return new;
  end if;

  -- En ospecificerad kategori ska inte ersätta ett mer specifikt minne.
  insert into public.item_memory (household_id, name_norm, category, place_id, qty_type, updated_at)
    values (new.household_id, v_name_norm, new.category, new.place_id, new.qty_type, now())
    on conflict (household_id, name_norm) do update
      set category = excluded.category,
          place_id = excluded.place_id,
          qty_type = excluded.qty_type,
          updated_at = excluded.updated_at
      where case
        when excluded.category = 'other' and item_memory.category <> 'other' then false
        else true
      end;
  return new;
end $$;
revoke execute on function public.items_write_item_memory() from public, anon, authenticated;

create or replace function public.restore_inventory_reset(p_household_id uuid, p_created_at timestamptz default null) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_reset public.inventory_resets;
  v_restored int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_household_id is null or not public.is_member(p_household_id) then
    raise exception 'household access denied' using errcode = '42501';
  end if;

  select * into v_reset from public.inventory_resets where household_id = p_household_id for update;
  if not found then
    raise exception 'Det finns ingen nollställning att ångra' using errcode = 'P0002';
  end if;
  if p_created_at is not null and v_reset.created_at is distinct from p_created_at then
    raise exception 'Kopian har ersatts av en nyare nollställning' using errcode = '40001';
  end if;
  if v_reset.created_at < now() - interval '30 days' then
    raise exception 'Kopian är äldre än 30 dagar' using errcode = 'P0002';
  end if;

  -- Signal till varuminnets trigger: en ångrad nollställning ska inte ändra minnet.
  perform pg_catalog.set_config('kylskapet.skip_item_memory', 'on', true);

  insert into public.items
  select r.*
  from jsonb_array_elements(v_reset.items) e(value),
       lateral jsonb_populate_record(null::public.items, e.value) r
  where r.household_id = p_household_id
    and exists (select 1 from public.places pl where pl.id = r.place_id and pl.household_id = p_household_id)
  on conflict do nothing;
  get diagnostics v_restored = row_count;
  perform pg_catalog.set_config('kylskapet.skip_item_memory', '', true);

  delete from public.inventory_resets where household_id = p_household_id;
  return jsonb_build_object('restored', v_restored, 'skipped', v_reset.item_count - v_restored);
end $$;

revoke all on function public.restore_inventory_reset(uuid, timestamptz) from public, anon;
grant execute on function public.restore_inventory_reset(uuid, timestamptz) to authenticated;
