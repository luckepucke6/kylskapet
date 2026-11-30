-- 0005: inbjudningar till hushåll via engångskod (7 dagar).
-- Tabellen nås bara via RPC (RLS på, inga policyer).
create table household_invites (
  code text primary key,
  household_id uuid not null references households(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz
);
alter table household_invites enable row level security;
revoke all on household_invites from anon, authenticated;

create function create_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  hid uuid;
  new_code text;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select m.household_id into hid from public.household_members m
    where m.user_id = uid order by m.created_at, m.household_id limit 1;
  if hid is null then
    raise exception 'no household' using errcode = '22023';
  end if;
  delete from public.household_invites where expires_at < now() or used_at is not null;
  -- högst 10 aktiva koder per hushåll
  if (select count(*) from public.household_invites where household_id = hid) >= 10 then
    raise exception 'too many active invites' using errcode = '54000';
  end if;
  new_code := upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 8));
  insert into public.household_invites (code, household_id, created_by) values (new_code, hid, uid);
  return new_code;
end $$;

create function accept_invite(invite_code text) returns uuid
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
    if exists (select 1 from public.items where household_id = cur)
       or exists (select 1 from public.shopping_items where household_id = cur)
       or exists (select 1 from public.staples where household_id = cur)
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

revoke execute on function create_invite() from public, anon;
revoke execute on function accept_invite(text) from public, anon;
grant execute on function create_invite() to authenticated;
grant execute on function accept_invite(text) to authenticated;
