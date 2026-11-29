create table if not exists public.studio_entries (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 id text not null, volume integer not null check(volume between 1 and 40), name text not null,
 scientific text, section text, status text not null default 'Candidate', description text, identification text, habitat text, lifecycle text, safety text, sources text, artwork_path text,
 primary key(owner_id,id));
alter table public.studio_entries enable row level security;
revoke all on public.studio_entries from anon;
grant select,insert,update,delete on public.studio_entries to authenticated;
drop policy if exists owner_only on public.studio_entries;
create policy owner_only on public.studio_entries for all to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid());
insert into storage.buckets(id,name,public) values ('studio-art','studio-art',false) on conflict(id) do nothing;
drop policy if exists studio_art_owner on storage.objects;
create policy studio_art_owner on storage.objects for all to authenticated using (bucket_id='studio-art' and (storage.foldername(name))[1]=auth.uid()::text) with check (bucket_id='studio-art' and (storage.foldername(name))[1]=auth.uid()::text);
