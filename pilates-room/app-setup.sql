-- ---------- v-tpr-app: The Pilates Room by Chloe client app (/pilates-room/app.html) ----------
-- Same database and login as the Mr & Mrs tracker. Clients who sign in through the Pilates Room app are tagged
-- studio = 'tpr' so Chloe's coach view lists only her studio clients (the Mr & Mrs tracker still sees everyone).
alter table public.profiles add column if not exists studio text check (studio in ('tpr'));
create index if not exists profiles_studio_idx on public.profiles (studio);

-- a client may tag herself once (null -> 'tpr'); only a coach can change or clear it afterwards
create or replace function public.protect_studio() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.studio is distinct from old.studio and auth.uid() is not null and not public.is_coach()
     and not (old.studio is null and new.studio = 'tpr') then
    new.studio := old.studio;
  end if;
  return new;
end $$;
drop trigger if exists profiles_protect_studio on public.profiles;
create trigger profiles_protect_studio before update on public.profiles
  for each row execute function public.protect_studio();

-- The Chloe Method journey: completed sessions from Chloe's check-in (rewards card), matched by email.
-- Returns null when the client has no rewards card yet (the app then counts sessions logged in the app).
create or replace function public.tpr_journey(p_user uuid) returns int
language sql stable security definer set search_path = public as $$
  select m.sessions
  from public.profiles p
  join public.tpr_members m on lower(m.email) = lower(p.email) and not m.archived
  where p.id = p_user and (p_user = auth.uid() or public.is_coach())
  order by m.sessions desc
  limit 1
$$;
revoke all on function public.tpr_journey(uuid) from public, anon;
grant execute on function public.tpr_journey(uuid) to authenticated;
