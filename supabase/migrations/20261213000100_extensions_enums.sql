-- Extensions and enums. Enum values mirror packages/shared (a DB test checks they stay equal).

create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists vector with schema extensions;

create type public.part_family as enum (
  'ball_bearing', 'roller_bearing', 'v_belt', 'timing_belt', 'oil_seal', 'o_ring',
  'prox_sensor', 'solenoid_valve', 'contactor', 'other'
);
create type public.equiv_tier as enum ('exact', 'interchangeable', 'substitute');
create type public.org_type as enum ('factory', 'dealer', 'repair_shop', 'runner');
create type public.stock_source as enum ('confirmed_reply', 'spreadsheet', 'paper_photo', 'voice', 'history');
create type public.stock_unit as enum ('pcs', 'set', 'mtr');
create type public.urgency as enum ('line_down', 'today', 'this_week');
create type public.request_status as enum (
  'parsing', 'needs_info', 'searching', 'offers', 'accepted', 'fulfilling', 'done', 'failed'
);
create type public.candidate_reply as enum ('have', 'dont_have', 'price', 'no_reply');
create type public.part_condition as enum ('new', 'surplus', 'used', 'refurb');
create type public.offer_status as enum ('open', 'accepted', 'released');
create type public.fulfilment_mode as enum ('pickup', 'rider', 'loan');
create type public.fulfilment_status as enum ('assigned', 'picked', 'delivered');
create type public.contact_channel as enum ('whatsapp', 'telegram', 'sim');
