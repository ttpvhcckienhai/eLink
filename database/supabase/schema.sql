-- Chạy một lần trong SQL Editor. Không cấp quyền cho trình duyệt.
begin;
create table if not exists public.elink_records (
  namespace text not null check (namespace ~ '^[a-z][a-z0-9_]{0,39}$'),
  path text not null check (path ~ '^(links|users|sessions|audit|backups|visits|visitpacks|auditpacks)/[a-f0-9]+[.]enc$'),
  payload bytea not null,
  revision uuid not null,
  primary key(namespace,path)
);
alter table public.elink_records enable row level security;
revoke all on public.elink_records from public, anon, authenticated;
grant select, insert, update, delete on public.elink_records to service_role;
commit;
