create table public.spieler (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 3 and 20),
  schluessel text not null unique,
  erstellt timestamptz not null default now()
);
create table public.staende (
  spieler_id uuid primary key references public.spieler(id) on delete cascade,
  daten jsonb not null check (jsonb_typeof(daten) = 'object' and octet_length(daten::text) < 600000),
  version integer not null default 1,
  geaendert timestamptz not null default now()
);
-- Bremse gegen massenhafte Anmeldungen, nur für die Edge Function
create table public.anmeldebremse (
  id bigint generated always as identity primary key,
  herkunft text not null,
  zeit timestamptz not null default now()
);
create index anmeldebremse_herkunft_zeit on public.anmeldebremse (herkunft, zeit);

alter table public.spieler enable row level security;
alter table public.staende enable row level security;
alter table public.anmeldebremse enable row level security;

revoke all on public.spieler, public.staende, public.anmeldebremse from anon, authenticated;
grant select on public.spieler to authenticated;
grant select, insert, update on public.staende to authenticated;
grant all on public.spieler, public.staende, public.anmeldebremse to service_role;

create policy "eigener Spieler" on public.spieler for select to authenticated using (id = (select auth.uid()));
create policy "eigenen Stand lesen" on public.staende for select to authenticated using (spieler_id = (select auth.uid()));
create policy "eigenen Stand anlegen" on public.staende for insert to authenticated with check (spieler_id = (select auth.uid()));
create policy "eigenen Stand aendern" on public.staende for update to authenticated using (spieler_id = (select auth.uid())) with check (spieler_id = (select auth.uid()));

-- Speichert nur, wenn inzwischen kein anderes Geraet gespeichert hat. Liefert die neue Version, oder -1 bei einem neueren Stand.
create function public.stand_sichern(p_daten jsonb, p_basis integer) returns integer
language plpgsql security invoker set search_path = '' as $$
declare v integer;
begin
  if p_basis = 0 then
    insert into public.staende (spieler_id, daten) values ((select auth.uid()), p_daten)
    on conflict (spieler_id) do nothing returning version into v;
  else
    update public.staende set daten = p_daten, version = version + 1, geaendert = now()
    where spieler_id = (select auth.uid()) and version = p_basis returning version into v;
  end if;
  return coalesce(v, -1);
end $$;
revoke execute on function public.stand_sichern(jsonb, integer) from public, anon;
grant execute on function public.stand_sichern(jsonb, integer) to authenticated;
