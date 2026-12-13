-- Lås berörda varor i samma ordning för alla lageravdrag.
create or replace function public.apply_usage(usage jsonb) returns setof public.items
language plpgsql security invoker set search_path = '' as $$
declare
  u jsonb;
  it public.items;
  ids uuid[];
  v_strict boolean;
  v_quantity_field text;
  v_steps int;
  v_count numeric;
  v_amount numeric;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if usage is null or jsonb_typeof(usage) <> 'array' then
    raise exception 'usage must be a jsonb array' using errcode = '22023';
  end if;

  select array(select (entry->>'item_id')::uuid from jsonb_array_elements(usage) as entries(entry))
    into ids;
  perform id from public.items where id = any(ids) order by id for update;

  for u in select * from jsonb_array_elements(usage) loop
    -- RLS döljer andra hushålls varor. Läs den redan låsta radens aktuella saldo.
    select * into it from public.items where id = (u->>'item_id')::uuid;
    if not found or not public.is_member(it.household_id) then
      raise exception 'item not found or access denied: %', u->>'item_id' using errcode = '42501';
    end if;

    v_strict := coalesce((u->>'strict')::boolean, false);
    if v_strict then
      v_quantity_field := case it.qty_type when 'level' then 'steps' when 'count' then 'count' else 'amount' end;
      if u->>v_quantity_field is null then
        raise exception 'missing usage value: %', v_quantity_field using errcode = '22023';
      end if;
    end if;

    begin
      v_steps  := coalesce((u->>'steps')::int, 1);
      v_count  := coalesce((u->>'count')::numeric, 1);
      v_amount := coalesce((u->>'amount')::numeric, 0);
    exception when invalid_text_representation or numeric_value_out_of_range then
      if v_strict then
        raise exception 'invalid usage values' using errcode = '22023';
      end if;
      raise;
    end;
    if v_steps < 0 or v_count < 0 or v_amount < 0
       or v_count in ('NaN','Infinity') or v_amount in ('NaN','Infinity') then
      raise exception 'invalid usage values' using errcode = '22023';
    end if;

    -- Jämför med den låsta radens tidsstämpel om anroparen skickade en.
    if u ? 'expected_updated_at' and it.updated_at <> (u->>'expected_updated_at')::timestamptz then
      raise exception 'Varan ändrades av någon annan. Inget lageravdrag gjordes.' using errcode = '40001';
    end if;

    -- Kontrollera datum och märkning efter radlåset, före avdraget.
    -- Matcha rått kött som i assessDate, med undantag för torrvaror och tillagat kött.
    if (it.date_kind = 'use_by' and (
         it.expires_on is null or not isfinite(it.expires_on)
         or it.expires_on < (clock_timestamp() at time zone 'Europe/Stockholm')::date
       ))
       or (it.date_kind is null
         and exists (select 1 from public.places where id = it.place_id and kind = 'fridge')
         and exists (
           select 1
           from regexp_split_to_table(lower(normalize(it.name)), '[^[:alnum:]]+') as words(word)
           having bool_or(
             word ~ '^kyckling(filé(er)?|bröst|lår(filé(er)?)?|innerfilé(er)?|ben|vinge|vingar|klubba|klubbor|färs)?$'
             or word ~ '^((nöt|fläsk|lamm|kalv|vilt|gris)?kött|(nöt|bland|fläsk|lamm|kalv|vilt|taco)?färs|köttfärs|fläskfilé|ytterfilé|oxfilé|entrecôte|kotlett(er)?|lövbiff|ryggbiff|råbiff|fläskkarré|grytbitar)$'
             or (it.category = 'meat' and word = 'rå')
           )
           and not bool_or(word ~ '^(grillad|stekt|kokt|tillagad|rökt|färdiglagad)[[:alpha:]]*$')
           and not bool_or(word ~ '^(mjölkpulver|torrmjölk|(tomat)?ketchup|[[:alpha:]]*mjöl|[[:alpha:]]*gryn|[[:alpha:]]*buljong(tärningar?|pulver)?|pasta|ris)$')
         )
       ) then
      raise exception 'Datummärkningen hindrar användning av %. Inget lageravdrag gjordes.', it.name
        using errcode = '22023';
    end if;

    -- Varje post läser det aktuella lagret, även efter tidigare avdrag på samma rad.
    if v_strict and (case it.qty_type
      when 'level' then v_steps::numeric > it.level::numeric
      when 'count' then v_count > it.count
      else v_amount > it.amount
    end) then
      raise exception 'Det räcker inte i lagret för %. Inget lageravdrag gjordes.', it.name
        using errcode = '22003';
    end if;

    if it.qty_type = 'level' then
      update public.items set level = greatest(0, level - v_steps) where id = it.id;
    elsif it.qty_type = 'count' then
      update public.items set count = greatest(0, count - v_count) where id = it.id;
    else
      update public.items set amount = greatest(0, amount - v_amount) where id = it.id;
    end if;
  end loop;

  return query select * from public.items where id = any(ids);
end $$;
