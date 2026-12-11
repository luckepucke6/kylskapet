-- Atomisk batchregistrering. Upprepade objekt i samma batch räknas ihop på samma lagerrad.
create table if not exists public.scan_batches (
  household_id uuid not null references public.households(id) on delete cascade,
  request_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (household_id, request_id)
);

alter table public.scan_batches enable row level security;
revoke all on public.scan_batches from public, anon;
grant select, insert on public.scan_batches to authenticated;

drop policy if exists scan_batches_select on public.scan_batches;
create policy scan_batches_select on public.scan_batches
  for select to authenticated using (public.is_member(household_id));
drop policy if exists scan_batches_insert on public.scan_batches;
create policy scan_batches_insert on public.scan_batches
  for insert to authenticated with check (public.is_member(household_id));

create or replace function public.add_scanned_items(scanned_items jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  scanned jsonb;
  merged_scanned_items jsonb;
  v_item public.items;
  v_item_id uuid;
  v_household_id uuid;
  v_place_id uuid;
  v_barcode text;
  v_name text;
  v_category_text text;
  v_category public.item_cat;
  v_image_url text;
  v_quantity numeric;
  v_total_quantity numeric := 0;
  v_scan_index integer;
  v_request_id uuid;
  v_inserted_rows integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if scanned_items is null or jsonb_typeof(scanned_items) <> 'array' then
    raise exception 'scanned_items must be a jsonb array' using errcode = '22023';
  end if;
  if jsonb_array_length(scanned_items) = 0 then
    return;
  end if;
  if jsonb_array_length(scanned_items) > 200 then
    raise exception 'scanned_items cannot contain more than 200 rows' using errcode = '22023';
  end if;
  if jsonb_typeof(scanned_items->0) <> 'object' then
    raise exception 'each scanned item must be an object' using errcode = '22023';
  end if;

  v_household_id := (scanned_items->0->>'household_id')::uuid;
  v_request_id := (scanned_items->0->>'request_id')::uuid;
  if v_request_id is null or not public.is_member(v_household_id) then
    raise exception 'household access denied' using errcode = '42501';
  end if;

  -- The primary key makes retries safe even if a member deletes scan event history.
  insert into public.scan_batches (household_id, request_id)
    values (v_household_id, v_request_id)
    on conflict (household_id, request_id) do nothing;
  get diagnostics v_inserted_rows = row_count;
  if v_inserted_rows = 0 then
    return;
  end if;

  for scanned in select value from jsonb_array_elements(scanned_items) loop
    if jsonb_typeof(scanned) <> 'object' then
      raise exception 'each scanned item must be an object' using errcode = '22023';
    end if;
    if (scanned->>'household_id')::uuid is distinct from v_household_id
       or (scanned->>'request_id')::uuid is distinct from v_request_id then
      raise exception 'all items must share the same household and request id' using errcode = '22023';
    end if;

    v_place_id := (scanned->>'place_id')::uuid;
    v_barcode := scanned->>'barcode';
    v_name := btrim(scanned->>'name');
    v_category_text := coalesce(nullif(scanned->>'category', ''), 'other');
    v_image_url := nullif(scanned->>'image_url', '');
    v_quantity := (scanned->>'count')::numeric;

    if v_barcode is null or v_barcode !~ '^\d{8,14}$'
       or v_name is null or char_length(v_name) < 1 or char_length(v_name) > 100
       or v_category_text not in ('dairy','meat','produce','dry','spice','frozen','bread','drink','other')
       or v_quantity is null or v_quantity <> trunc(v_quantity) or v_quantity < 1 or v_quantity > 1000 then
      raise exception 'invalid scanned item' using errcode = '22023';
    end if;
    v_total_quantity := v_total_quantity + v_quantity;
    if v_total_quantity > 1000 then
      raise exception 'scanned_items count cannot exceed 1000 in total' using errcode = '22023';
    end if;
    v_category := v_category_text::public.item_cat;

    if not public.is_member(v_household_id) then
      raise exception 'household access denied' using errcode = '42501';
    end if;
    perform 1 from public.places
      where public.places.id = v_place_id and public.places.household_id = v_household_id;
    if not found then
      raise exception 'place not found or access denied' using errcode = '42501';
    end if;
  end loop;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'place_id', merged.place_id,
        'barcode', merged.barcode,
        'name', merged.name,
        'category', merged.category,
        'image_url', merged.image_url,
        'count', merged.count
      ) order by merged.place_id, merged.barcode
    ),
    '[]'::jsonb
  )
  into merged_scanned_items
  from (
    select
      (value->>'place_id')::uuid as place_id,
      value->>'barcode' as barcode,
      min(btrim(value->>'name')) as name,
      min(coalesce(nullif(value->>'category', ''), 'other')) as category,
      min(nullif(value->>'image_url', '')) as image_url,
      sum((value->>'count')::numeric) as count
    from jsonb_array_elements(scanned_items) as input(value)
    group by (value->>'place_id')::uuid, value->>'barcode'
  ) as merged;

  -- Acquire every item lock in the same order before changing any inventory rows.
  for scanned in
    select value
    from jsonb_array_elements(merged_scanned_items)
    order by (value->>'place_id')::uuid, value->>'barcode'
  loop
    v_place_id := (scanned->>'place_id')::uuid;
    v_barcode := scanned->>'barcode';
    perform pg_advisory_xact_lock(hashtext(v_household_id::text || ':' || v_place_id::text || ':' || v_barcode));
  end loop;

  for scanned in select value from jsonb_array_elements(merged_scanned_items) loop
    v_place_id := (scanned->>'place_id')::uuid;
    v_barcode := scanned->>'barcode';
    v_name := scanned->>'name';
    v_category := (scanned->>'category')::public.item_cat;
    v_image_url := nullif(scanned->>'image_url', '');
    v_quantity := (scanned->>'count')::numeric;

    select i.* into v_item
      from public.items i
      where i.household_id = v_household_id
        and i.barcode = v_barcode
        and i.place_id = v_place_id
        and i.qty_type = 'count'
      order by i.created_at, i.id
      limit 1
      for update;

    if found then
      update public.items
        set count = v_item.count + v_quantity
        where id = v_item.id
        returning id into v_item_id;
    else
      insert into public.items (
        household_id, place_id, name, category, qty_type, count, barcode, image_url
      ) values (
        v_household_id, v_place_id, v_name, v_category, 'count', v_quantity, v_barcode, v_image_url
      ) returning id into v_item_id;
    end if;

    for v_scan_index in 1..v_quantity::integer loop
      insert into public.scan_events (household_id, barcode, mode, status, item_id, device)
        values (v_household_id, v_barcode, 'in', 'matched', v_item_id, 'batch:' || v_request_id::text);
    end loop;
  end loop;
end $$;

revoke all on function public.add_scanned_items(jsonb) from public, anon;
grant execute on function public.add_scanned_items(jsonb) to authenticated;
