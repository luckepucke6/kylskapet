-- Makron per portion för sparade recept och biblioteksrecept. Nullable, idempotent.
-- Rör inga RLS-policys eller grants.
alter table public.saved_recipes add column if not exists macros jsonb;
alter table public.library_recipes add column if not exists macros jsonb;

do $$
declare
  t text;
  cname text;
begin
  foreach t in array array['saved_recipes', 'library_recipes'] loop
    cname := t || '_macros_check';
    if not exists (
      select 1 from pg_constraint
      where conname = cname and conrelid = ('public.' || t)::regclass
    ) then
      execute format($f$
        alter table public.%I add constraint %I check (
          macros is null or coalesce(
            jsonb_typeof(macros) = 'object'
            and jsonb_typeof(macros->'kcal') = 'number' and (macros->>'kcal')::numeric between 0 and 3000
            and jsonb_typeof(macros->'protein') = 'number' and (macros->>'protein')::numeric between 0 and 500
            and jsonb_typeof(macros->'carbs') = 'number' and (macros->>'carbs')::numeric between 0 and 500
            and jsonb_typeof(macros->'fat') = 'number' and (macros->>'fat')::numeric between 0 and 500
            and jsonb_typeof(macros->'approx') = 'boolean'
            and octet_length(macros::text) < 300,
            false -- saknad nyckel (null) räknas som ogiltig
          )
        )$f$, t, cname);
    end if;
  end loop;
end $$;
