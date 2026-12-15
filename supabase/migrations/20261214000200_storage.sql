alter table seubeat.products add column storage_bytes bigint not null default 0 check(storage_bytes between 0 and 65000000);
create or replace function seubeat.guard_storage() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin
  perform pg_advisory_xact_lock(75621402);
  if (select coalesce(sum(storage_bytes),0) from seubeat.products)+new.storage_bytes>900000000 then
    raise exception 'Limite de armazenamento da SeuBeat atingido' using errcode='SB001';
  end if;
  return new;
end $$;
revoke all on function seubeat.guard_storage() from public;
create trigger guard_storage before insert on seubeat.products for each row execute function seubeat.guard_storage();
