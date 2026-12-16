-- Kör bara med psql mot en tillfällig lokal testdatabas med alla migrationer (inklusive 0039).
-- Kör med psql -v ON_ERROR_STOP=1 "$DB_URL" -f supabase/tests/recipe_macros.sql.
-- Testet testar CHECK-villkoren mot constraintens uttryck och ändrar ingen data (allt i en transaktion som rullas tillbaka).
set plpgsql.check_asserts = on;
begin;

do $$
declare
  t text;
  expr text;
  good jsonb := '{"kcal":500,"protein":30,"carbs":50,"fat":20,"approx":true}';
  bad jsonb;
  ok boolean;
begin
  foreach t in array array['saved_recipes', 'library_recipes'] loop
    -- Kolumnen finns och är nullable jsonb
    assert exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = t and column_name = 'macros'
        and data_type = 'jsonb' and is_nullable = 'YES'
    ), t || ': macros saknas eller är inte nullable jsonb';

    -- Constraint finns
    select pg_get_constraintdef(oid) into expr from pg_constraint
    where conrelid = ('public.' || t)::regclass and conname = t || '_macros_check';
    assert expr is not null, t || ': check-constraint saknas';

    -- Giltigt värde och null klarar villkoret; ogiltiga stoppas.
    -- Villkoret utvärderas som ett skalärt uttryck med macros ersatt av testvärdet.
    foreach bad in array array[
      '[]'::jsonb,
      '{"kcal":3001,"protein":1,"carbs":1,"fat":1,"approx":true}',
      '{"kcal":1,"protein":501,"carbs":1,"fat":1,"approx":true}',
      '{"kcal":-1,"protein":1,"carbs":1,"fat":1,"approx":true}',
      '{"kcal":"1","protein":1,"carbs":1,"fat":1,"approx":true}',
      '{"kcal":1,"protein":1,"carbs":1,"approx":true}',
      '{"kcal":1,"protein":1,"carbs":1,"fat":1,"approx":"ja"}',
      jsonb_build_object('kcal',1,'protein',1,'carbs',1,'fat',1,'approx',true,'x',repeat('a',300))
    ] loop
      begin
        execute format('select %L::jsonb is null or coalesce(%s, false)',
          bad::text, replace(replace(expr, 'CHECK (', '('), 'macros', quote_literal(bad::text) || '::jsonb')) into ok;
      exception when others then ok := false;
      end;
      assert not ok, t || ': ogiltigt värde godkändes: ' || bad::text;
    end loop;

    -- Null-fall: SQL-null ska godkännas av villkoret (NULL i en CHECK räknas som uppfyllt)
    execute format('select %s is not false', replace(replace(expr, 'CHECK (', '('), 'macros', 'null::jsonb')) into ok;
    assert ok, t || ': null nekades';

    execute format('select %s', replace(replace(expr, 'CHECK (', '('), 'macros', quote_literal(good::text) || '::jsonb')) into ok;
    assert ok, t || ': giltigt värde nekades';
  end loop;
end $$;

rollback;
