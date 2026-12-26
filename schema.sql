-- HelpNow V2 — exécuter une seule fois dans un nouveau projet Supabase.
begin;
create schema helpnow_private;
revoke all on schema helpnow_private from public, anon, authenticated;
grant usage on schema helpnow_private to authenticated;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 role text not null check(role in ('client','pro')), name text not null default '' check(char_length(name)<=100)
);
create table public.providers (
 id uuid primary key references public.profiles(id) on delete cascade,
 name text not null check(char_length(name) between 2 and 100),
 category text not null check(category in ('Électricité','Plomberie','Ménage','Bricolage','Jardinage','Déménagement')),
 city text not null check(char_length(city) between 2 and 100),
 postcode text not null check(postcode ~ '^[0-9]{5}$'),
 description text not null check(char_length(description) between 10 and 1500),
 approved boolean not null default false
);
create table public.requests (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references public.profiles(id) on delete cascade,
 provider_id uuid not null references public.providers(id) on delete cascade,
 city text not null check(char_length(city) between 2 and 100),
 description text not null check(char_length(description) between 10 and 2000),
 status text not null default 'pending' check(status in ('pending','quoted','accepted','declined','cancelled')),
 quote_cents integer check(quote_cents between 1 and 100000000),
 quote_message text check(char_length(quote_message)<=1500),
 created_at timestamptz not null default now()
);
create index on public.requests(client_id);
create index on public.requests(provider_id);
create index on public.providers(category,postcode);
alter table public.profiles enable row level security;
alter table public.providers enable row level security;
alter table public.requests enable row level security;
revoke all on public.profiles, public.providers, public.requests from public, anon, authenticated;
grant select on public.providers to anon, authenticated;
grant select on public.profiles, public.requests to authenticated;
grant update(name) on public.profiles to authenticated;
grant insert(id,name,category,city,postcode,description) on public.providers to authenticated;
grant update(name,category,city,postcode,description) on public.providers to authenticated;
grant insert(client_id,provider_id,city,description) on public.requests to authenticated;

create policy profile_own on public.profiles for select to authenticated using (id=(select auth.uid()));
create policy profile_edit on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy provider_public on public.providers for select to anon using (approved);
create policy provider_private on public.providers for select to authenticated using (approved or id=(select auth.uid()));
create policy provider_create on public.providers for insert to authenticated with check(id=(select auth.uid()) and not approved and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='pro'));
create policy provider_edit on public.providers for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy request_view on public.requests for select to authenticated using(client_id=(select auth.uid()) or provider_id=(select auth.uid()));
create policy request_create on public.requests for insert to authenticated with check(
 client_id=(select auth.uid()) and client_id<>provider_id and status='pending' and quote_cents is null and quote_message is null
 and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='client')
 and exists(select 1 from public.providers p where p.id=provider_id and p.approved)
);
-- Tout changement du profil pro exige une nouvelle validation humaine.
create function helpnow_private.reset_provider_approval() returns trigger language plpgsql set search_path='' as $$
begin
 if row(new.name,new.category,new.city,new.postcode,new.description) is distinct from row(old.name,old.category,old.city,old.postcode,old.description) then new.approved:=false; end if;
 return new;
end $$;
create trigger reapprove_provider before update on public.providers for each row execute function helpnow_private.reset_provider_approval();

create function helpnow_private.create_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,role,name) values(new.id,case when new.raw_user_meta_data->>'role'='pro' then 'pro' else 'client' end,left(coalesce(new.raw_user_meta_data->>'name',''),100));
 return new;
end $$;
create trigger helpnow_new_user after insert on auth.users for each row execute function helpnow_private.create_profile();
revoke all on function helpnow_private.create_profile() from public, anon, authenticated;
revoke all on function helpnow_private.reset_provider_approval() from public, anon, authenticated;

-- Transition de statut atomique, strictement réservée aux parties.
create function helpnow_private.transition_request(p_id uuid,p_action text,p_amount integer default null,p_message text default null)
returns void language plpgsql security definer set search_path='' as $$
declare r public.requests%rowtype; actor uuid := auth.uid();
begin
 if actor is null then raise exception 'Connexion requise'; end if;
 select * into r from public.requests where id=p_id for update;
 if not found or (actor<>r.client_id and actor<>r.provider_id) then raise exception 'Demande inaccessible'; end if;
 if p_action='quote' and actor=r.provider_id and r.status='pending' and p_amount between 1 and 100000000 and char_length(coalesce(p_message,''))<=1500 then
   update public.requests set status='quoted',quote_cents=p_amount,quote_message=coalesce(p_message,'') where id=p_id;
 elsif p_action='accept' and actor=r.client_id and r.status='quoted' then
   update public.requests set status='accepted' where id=p_id;
 elsif p_action='decline' and ((actor=r.client_id and r.status='quoted') or (actor=r.provider_id and r.status='pending')) then
   update public.requests set status='declined' where id=p_id;
 elsif p_action='cancel' and actor=r.client_id and r.status in ('pending','quoted') then
   update public.requests set status='cancelled' where id=p_id;
 else raise exception 'Action non autorisée'; end if;
end $$;
revoke all on function helpnow_private.transition_request(uuid,text,integer,text) from public, anon, authenticated;
grant execute on function helpnow_private.transition_request(uuid,text,integer,text) to authenticated;
create function public.transition_request(p_id uuid,p_action text,p_amount integer default null,p_message text default null)
returns void language sql security invoker set search_path='' as $$
 select helpnow_private.transition_request(p_id,p_action,p_amount,p_message);
$$;
revoke all on function public.transition_request(uuid,text,integer,text) from public, anon, authenticated;
grant execute on function public.transition_request(uuid,text,integer,text) to authenticated;
commit;
