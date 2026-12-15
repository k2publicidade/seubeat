alter table seubeat.users alter column pass drop not null;
alter table seubeat.users add column auth_id uuid unique references auth.users(id) on delete set null;
alter table seubeat.users add constraint auth_no_local_password check (auth_id is null or pass is null);
alter table seubeat.sessions add column auth_session uuid unique references auth.sessions(id) on delete cascade;
create function seubeat.invalidate_identity() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from seubeat.sessions where uid in (select id from seubeat.users where auth_id=new.id);
  if new.email is distinct from old.email then
    update seubeat.users set email=lower(new.email) where auth_id=new.id;
  end if;
  return new;
end $$;
revoke all on function seubeat.invalidate_identity() from public,anon,authenticated;
create trigger seubeat_invalidate after update of encrypted_password,email,banned_until on auth.users
for each row when (old.encrypted_password is distinct from new.encrypted_password or old.email is distinct from new.email or old.banned_until is distinct from new.banned_until)
execute function seubeat.invalidate_identity();
