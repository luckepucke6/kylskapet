-- Tillagad mat som egen flagga, så att en tillagad vara utan tider inte blir "vanlig" vid redigering.
alter table public.items add column if not exists is_cooked boolean not null default false;

-- Tidigare tillagade varor har redan en tillagningstid.
update public.items set is_cooked = true where cooked_at is not null and not is_cooked;

-- Uppdateringsfunktionen från 0032 sparar nu även flaggan (utelämnad flagga lämnar värdet orört).

create or replace function public.update_item_with_date_kind(item_id uuid, item_input jsonb)
returns setof public.items
language plpgsql security invoker set search_path = '' as $$
declare
  v_input public.items;
  v_saved public.items;
  v_previous_signal text;
  v_zoned_time constant text := '^[0-9]{4}-[0-9]{2}-[0-9]{2}[Tt ][0-9]{2}:[0-9]{2}(:[0-9]{2}([.][0-9]+)?)?([Zz]|[+-][0-9]{2}(:[0-9]{2}(:[0-9]{2})?|[0-9]{2}([0-9]{2})?)?)$';
begin
  if jsonb_typeof(item_input) is distinct from 'object'
     or not (item_input ?& array['expires_on', 'date_kind']) then
    raise exception 'item_input must include expires_on and date_kind' using errcode = '22023';
  end if;

  -- Kontrollera tidszonen innan PostgreSQL tolkar tiderna.
  if (item_input->>'cooked_at') !~ v_zoned_time or (item_input->>'chilled_at') !~ v_zoned_time then
    raise exception 'Ange tillagningstid och kyltid med Z eller en explicit UTC-offset.' using errcode = '22023';
  end if;
  v_input := jsonb_populate_record(null::public.items, item_input);
  if v_input.date_kind is not null
     and (v_input.date_kind not in ('best_before', 'use_by') or v_input.expires_on is null) then
    raise exception 'invalid date_kind' using errcode = '22023';
  end if;

  -- Bekräfta märkningen för just den här uppdateringen och återställ signalen efteråt.
  v_previous_signal := pg_catalog.current_setting('kylskapet.keep_date_kind', true);
  perform pg_catalog.set_config('kylskapet.keep_date_kind', item_id::text, true);
  update public.items i
    set place_id = v_input.place_id,
        name = v_input.name,
        category = v_input.category,
        qty_type = v_input.qty_type,
        level = v_input.level,
        count = v_input.count,
        amount = v_input.amount,
        unit = v_input.unit,
        barcode = v_input.barcode,
        image_url = v_input.image_url,
        nutrition = v_input.nutrition,
        search_terms = case when item_input ? 'search_terms' then v_input.search_terms else i.search_terms end,
        expires_on = v_input.expires_on,
        date_kind = v_input.date_kind,
        -- Äldre klienter kan utelämna tiderna. JSON-null rensar ett fält.
        cooked_at = case when item_input ? 'cooked_at' then v_input.cooked_at else i.cooked_at end,
        chilled_at = case when item_input ? 'chilled_at' then v_input.chilled_at else i.chilled_at end,
        reminder_on = case when item_input ? 'reminder_on' then v_input.reminder_on else i.reminder_on end,
        is_cooked = case when item_input ? 'is_cooked' then v_input.is_cooked else i.is_cooked end
    where i.id = item_id and public.is_member(i.household_id)
    returning i.* into v_saved;
  if not found then
    raise exception 'item not found or access denied' using errcode = '42501';
  end if;
  perform pg_catalog.set_config('kylskapet.keep_date_kind', coalesce(v_previous_signal, ''), true);

  return next v_saved;
end $$;

revoke all on function public.update_item_with_date_kind(uuid, jsonb) from public, anon;
grant execute on function public.update_item_with_date_kind(uuid, jsonb) to authenticated;
