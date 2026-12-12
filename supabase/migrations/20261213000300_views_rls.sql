-- Row-level security and masked views.
-- Base tables: RLS on, no policies → anon/authenticated read nothing; the service role and server-side
-- connections bypass RLS. Masked views run as their owner and expose only non-identifying columns.

set search_path = public, extensions;

do $$
declare t text;
begin
  foreach t in array array[
    'clusters', 'orgs', 'users', 'parts', 'part_aliases', 'part_xref', 'machine_models',
    'machine_model_parts', 'machines', 'inventory', 'requests', 'request_candidates', 'offers',
    'fulfilments', 'trust_events', 'kpi_events'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Public reference data: readable by anyone.
create policy clusters_read on public.clusters for select to anon, authenticated using (true);
create policy parts_read on public.parts for select to anon, authenticated using (true);
create policy part_aliases_read on public.part_aliases for select to anon, authenticated using (true);
create policy part_xref_read on public.part_xref for select to anon, authenticated using (true);

-- Directory without names, phones, GSTIN or exact location.
create view public.v_orgs_masked as
select
  o.id,
  o.type,
  o.cluster_id,
  o.area_label,
  st_y(o.geo_approx::geometry) as approx_lat,
  st_x(o.geo_approx::geometry) as approx_lon,
  o.families,
  o.trust_score,
  o.fills,
  o.gstin_valid as gst_verified,
  o.is_demo
from public.orgs o;

-- Offers with the supplier masked; name/address/contact appear only once the offer is accepted.
create view public.v_offers_masked as
select
  f.id,
  f.request_id,
  f.org_id,
  o.type as org_type,
  o.area_label,
  c.distance_m,
  case when f.status = 'accepted' then o.name end as org_name,
  case when f.status = 'accepted' then o.address_label end as org_address_label,
  case when f.status = 'accepted' then o.gstin end as org_gstin,
  case when f.status = 'accepted' then o.contact_via end as org_contact_via,
  f.part_id,
  f.part_tier,
  f.part_label,
  f.qty,
  f.price_paise,
  f.condition,
  f.eta_min,
  o.trust_score,
  o.fills,
  o.gstin_valid as gst_verified,
  f.proof_photo_path,
  f.score,
  f.status,
  f.accepted_at,
  f.created_at
from public.offers f
join public.orgs o on o.id = f.org_id
join public.request_candidates c on c.request_id = f.request_id and c.org_id = f.org_id;

revoke all on public.v_orgs_masked, public.v_offers_masked from anon, authenticated;
grant select on public.v_orgs_masked to anon, authenticated;
-- v_offers_masked stays server-only until buyer auth exists: an accepted offer's identity must reach
-- only that buyer, and the anon key cannot tell buyers apart.
grant select on public.v_offers_masked to service_role;
