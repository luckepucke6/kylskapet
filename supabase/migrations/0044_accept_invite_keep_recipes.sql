-- Skydda recept och matsedel när någon går med i ett annat hushåll.
-- Orsak: accept_invite (0005) kunde radera ett hushåll med sparade recept eller måltider.
-- Fix: lås hushållet före kontrollen och räkna även recept och måltider från och med idag som innehåll.
-- Körs manuellt, en fil. Additiv och idempotent.

create or replace function public.accept_invite(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  inv public.household_invites;
  cur uuid;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));

  select * into inv from public.household_invites
    where code = upper(btrim(coalesce(invite_code, ''))) for update;
  if not found or inv.used_at is not null or inv.expires_at < now() then
    raise exception 'invalid or expired invite' using errcode = 'P0002';
  end if;

  select m.household_id into cur from public.household_members m
    where m.user_id = uid order by m.created_at, m.household_id limit 1;
  if cur = inv.household_id then
    return cur;
  end if;
  if cur is not null then
    -- Låset hindrar nya referenser mellan kontrollen och raderingen.
    perform 1 from public.households where id = cur for update;
    -- Kopian från Nollställ spärrar medvetet inte, annars fastnar den som tömt lagret för att gå med.
    -- Måltider före idag (svensk tid) spärrar inte heller: de är historik och raderas med hushållet.
    if exists (select 1 from public.items where household_id = cur)
       or exists (select 1 from public.shopping_items where household_id = cur)
       or exists (select 1 from public.staples where household_id = cur)
       or exists (select 1 from public.saved_recipes where household_id = cur)
       or exists (select 1 from public.meal_plan_entries where household_id = cur
                  and day >= (clock_timestamp() at time zone 'Europe/Stockholm')::date)
       or (select count(*) from public.household_members where household_id = cur) > 1 then
      raise exception 'own household not empty' using errcode = 'P0003';
    end if;
    delete from public.households where id = cur;  -- tomt hushåll, cascade
  end if;

  insert into public.household_members (household_id, user_id, role)
    values (inv.household_id, uid, 'member');
  update public.household_invites set used_at = now() where code = inv.code;
  return inv.household_id;
end $$;

revoke execute on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;
