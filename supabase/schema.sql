-- =============================================================================
-- TripSplit — Complete PostgreSQL 17 / Supabase Schema, RPCs & Demo Seed
-- Run this file once in Supabase SQL Editor to reproduce the live database.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Core Tables
CREATE TABLE IF NOT EXISTS public.trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  origin text,
  destination text,
  start_date date,
  end_date date,
  currency text NOT NULL DEFAULT 'INR',
  join_code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  description text,
  budget_cents bigint CHECK (budget_cents IS NULL OR budget_cents >= 0),
  is_demo boolean NOT NULL DEFAULT false,
  demo_slug text UNIQUE,
  closed_at timestamptz,
  admin_pin text,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  left_at timestamptz,
  avatar_color text NOT NULL DEFAULT '#C85A32',
  upi_id text,
  email text,
  note text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_members_trip_id ON public.members(trip_id);

CREATE TABLE IF NOT EXISTS public.stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  name text NOT NULL,
  pos double precision NOT NULL,
  mode_to_next text NOT NULL DEFAULT 'car'
    CHECK (mode_to_next IN ('car', 'bus', 'train', 'flight', 'bike', 'walk', 'ferry')),
  arrival timestamptz,
  departure timestamptz,
  duration_label text,
  notes text,
  lat double precision,
  lng double precision,
  distance_to_next_km double precision,
  travel_minutes_to_next integer,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_stops_trip_pos ON public.stops(trip_id, pos);

CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  title text NOT NULL,
  amount_cents bigint NOT NULL CHECK (amount_cents > 0),
  category text NOT NULL DEFAULT 'other'
    CHECK (category IN ('stay', 'food', 'transport', 'activities', 'shopping', 'other')),
  spent_on date NOT NULL,
  spent_at timestamptz,
  has_explicit_time boolean NOT NULL DEFAULT false,
  payer_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  split_type text NOT NULL DEFAULT 'equal'
    CHECK (split_type IN ('equal', 'exact', 'percentage', 'shares')),
  is_fixed boolean NOT NULL DEFAULT false,
  stop_id uuid REFERENCES public.stops(id) ON DELETE SET NULL,
  notes text,
  original_currency text,
  original_amount_cents bigint,
  fx_rate double precision NOT NULL DEFAULT 1.0,
  created_by_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_expenses_trip_date ON public.expenses(trip_id, spent_on);

CREATE TABLE IF NOT EXISTS public.expense_splits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  share_cents bigint NOT NULL CHECK (share_cents >= 0),
  override boolean NOT NULL DEFAULT false,
  weight double precision,
  UNIQUE (expense_id, member_id)
);
CREATE INDEX IF NOT EXISTS idx_expense_splits_expense ON public.expense_splits(expense_id);
CREATE INDEX IF NOT EXISTS idx_expense_splits_member ON public.expense_splits(member_id);

CREATE TABLE IF NOT EXISTS public.settlement_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  from_member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  to_member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  amount_cents bigint NOT NULL CHECK (amount_cents > 0),
  method text NOT NULL DEFAULT 'upi' CHECK (method IN ('upi', 'cash', 'bank', 'card', 'other')),
  note text,
  settled_at timestamptz NOT NULL DEFAULT now(),
  created_by_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  CHECK (from_member_id <> to_member_id)
);
CREATE INDEX IF NOT EXISTS idx_settlements_trip ON public.settlement_payments(trip_id);

CREATE TABLE IF NOT EXISTS public.checklist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'general'
    CHECK (category IN ('booking', 'packing', 'docs', 'gear', 'general')),
  is_done boolean NOT NULL DEFAULT false,
  assigned_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_checklist_trip ON public.checklist_items(trip_id);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  actor_name text NOT NULL,
  action_type text NOT NULL,
  summary text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_activity_trip_created ON public.activity_logs(trip_id, created_at DESC);

-- 2. Row-Level Security (link-based collaborative access)
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'trips','members','stops','expenses','expense_splits',
    'settlement_payments','checklist_items','activity_logs'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('DROP POLICY IF EXISTS open_all ON public.%I;', t);
    EXECUTE format('CREATE POLICY open_all ON public.%I FOR ALL TO public USING (true) WITH CHECK (true);', t);
    EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL;', t);
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', t);
    END IF;
  END LOOP;
END $$;

-- 3. Timestamps Trigger
CREATE OR REPLACE FUNCTION public.bump_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_members_updated ON public.members;
CREATE TRIGGER trg_members_updated BEFORE UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.bump_updated_at();

DROP TRIGGER IF EXISTS trg_trips_updated ON public.trips;
CREATE TRIGGER trg_trips_updated BEFORE UPDATE ON public.trips
  FOR EACH ROW EXECUTE FUNCTION public.bump_updated_at();

-- 4. ACID Expense Upsert RPC (Optimistic Concurrency + Exact Split Sum Invariant)
CREATE OR REPLACE FUNCTION public.upsert_expense_with_splits(
  p_expense_id uuid,
  p_trip_id uuid,
  p_title text,
  p_amount_cents bigint,
  p_category text,
  p_spent_on date,
  p_spent_at timestamptz,
  p_has_explicit_time boolean,
  p_payer_id uuid,
  p_split_type text,
  p_is_fixed boolean,
  p_stop_id uuid,
  p_notes text,
  p_original_currency text,
  p_original_amount_cents bigint,
  p_fx_rate double precision,
  p_actor_member_id uuid,
  p_actor_name text,
  p_expected_version integer,
  p_splits jsonb
)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_expense_id uuid;
  v_new_version integer;
  v_current_version integer;
  v_trip_status text;
  v_split_sum bigint;
  v_split_count integer;
  v_has_override boolean;
BEGIN
  SELECT status INTO v_trip_status FROM public.trips WHERE id = p_trip_id;
  IF v_trip_status IS NULL THEN RAISE EXCEPTION 'TRIP_NOT_FOUND: Trip does not exist.'; END IF;
  IF v_trip_status = 'closed' THEN RAISE EXCEPTION 'TRIP_CLOSED: Cannot modify expenses on a closed trip.'; END IF;
  IF p_amount_cents IS NULL OR p_amount_cents <= 0 THEN RAISE EXCEPTION 'INVALID_AMOUNT: Amount must be > 0.'; END IF;

  SELECT
    COALESCE(SUM((elem->>'share_cents')::bigint), 0),
    COUNT(*),
    COALESCE(BOOL_OR(COALESCE((elem->>'override')::boolean, false)), false)
  INTO v_split_sum, v_split_count, v_has_override
  FROM jsonb_array_elements(p_splits) AS elem;

  IF v_split_count = 0 THEN RAISE EXCEPTION 'EMPTY_SPLITS: Select at least one member.'; END IF;
  IF v_split_sum <> p_amount_cents THEN
    RAISE EXCEPTION 'SPLIT_SUM_MISMATCH: Splits sum to %, expected %.', v_split_sum, p_amount_cents;
  END IF;

  IF p_expense_id IS NULL THEN
    INSERT INTO public.expenses (
      trip_id, title, amount_cents, category, spent_on, spent_at, has_explicit_time,
      payer_id, split_type, is_fixed, stop_id, notes,
      original_currency, original_amount_cents, fx_rate, created_by_member_id, version
    ) VALUES (
      p_trip_id, trim(p_title), p_amount_cents, p_category, p_spent_on, p_spent_at, COALESCE(p_has_explicit_time, false),
      p_payer_id, p_split_type, COALESCE(p_is_fixed, false), p_stop_id, p_notes,
      p_original_currency, p_original_amount_cents, COALESCE(p_fx_rate, 1.0), p_actor_member_id, 1
    ) RETURNING id, version INTO v_expense_id, v_new_version;
  ELSE
    SELECT version INTO v_current_version FROM public.expenses WHERE id = p_expense_id AND trip_id = p_trip_id FOR UPDATE;
    IF v_current_version IS NULL THEN RAISE EXCEPTION 'EXPENSE_NOT_FOUND: Deleted by another member.'; END IF;
    IF p_expected_version IS NOT NULL AND v_current_version <> p_expected_version THEN
      RAISE EXCEPTION 'CONFLICT_VERSION: Another member updated this expense (server v%, yours v%).', v_current_version, p_expected_version;
    END IF;

    UPDATE public.expenses SET
      title = trim(p_title), amount_cents = p_amount_cents, category = p_category,
      spent_on = p_spent_on, spent_at = p_spent_at, has_explicit_time = COALESCE(p_has_explicit_time, false),
      payer_id = p_payer_id, split_type = p_split_type, is_fixed = COALESCE(p_is_fixed, false),
      stop_id = p_stop_id, notes = p_notes, original_currency = p_original_currency,
      original_amount_cents = p_original_amount_cents, fx_rate = COALESCE(p_fx_rate, 1.0),
      version = version + 1, updated_at = now()
    WHERE id = p_expense_id AND trip_id = p_trip_id
    RETURNING id, version INTO v_expense_id, v_new_version;

    DELETE FROM public.expense_splits WHERE expense_id = v_expense_id;
  END IF;

  INSERT INTO public.expense_splits (expense_id, member_id, share_cents, override, weight)
  SELECT v_expense_id, (elem->>'member_id')::uuid, (elem->>'share_cents')::bigint,
         COALESCE((elem->>'override')::boolean, false), NULLIF(elem->>'weight', '')::double precision
  FROM jsonb_array_elements(p_splits) AS elem;

  INSERT INTO public.activity_logs (trip_id, actor_name, action_type, summary)
  VALUES (
    p_trip_id,
    COALESCE(NULLIF(trim(p_actor_name), ''), 'Member'),
    CASE WHEN p_expense_id IS NULL THEN 'expense_added' ELSE 'expense_updated' END,
    CASE WHEN p_expense_id IS NULL THEN 'added ' || trim(p_title) ELSE 'updated ' || trim(p_title) END
  );

  RETURN jsonb_build_object('id', v_expense_id, 'version', v_new_version);
END;
$$;

-- 5. Atomic Stop Reorder & Optimistic Update RPCs
CREATE OR REPLACE FUNCTION public.reorder_stops(p_trip_id uuid, p_stop_ids uuid[], p_actor_name text DEFAULT 'Member')
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_idx integer := 1; v_id uuid;
BEGIN
  PERFORM id FROM public.stops WHERE trip_id = p_trip_id FOR UPDATE;
  FOREACH v_id IN ARRAY p_stop_ids LOOP
    UPDATE public.stops SET pos = v_idx * 1000.0, version = version + 1, updated_at = now()
    WHERE id = v_id AND trip_id = p_trip_id;
    v_idx := v_idx + 1;
  END LOOP;
  INSERT INTO public.activity_logs (trip_id, actor_name, action_type, summary)
  VALUES (p_trip_id, COALESCE(NULLIF(trim(p_actor_name), ''), 'Member'), 'route_reordered', 'reordered the trip route');
END;
$$;

CREATE OR REPLACE FUNCTION public.update_stop_safe(
  p_stop_id uuid, p_trip_id uuid, p_name text, p_mode_to_next text,
  p_arrival timestamptz, p_departure timestamptz, p_duration_label text,
  p_notes text, p_lat double precision, p_lng double precision,
  p_distance_to_next_km double precision, p_travel_minutes_to_next integer,
  p_expected_version integer, p_actor_name text DEFAULT 'Member'
)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_curr integer; v_new integer;
BEGIN
  SELECT version INTO v_curr FROM public.stops WHERE id = p_stop_id AND trip_id = p_trip_id FOR UPDATE;
  IF v_curr IS NULL THEN RAISE EXCEPTION 'STOP_NOT_FOUND: Removed by another member.'; END IF;
  IF p_expected_version IS NOT NULL AND v_curr <> p_expected_version THEN
    RAISE EXCEPTION 'CONFLICT_VERSION: Another member updated this stop (server v%, yours v%).', v_curr, p_expected_version;
  END IF;
  UPDATE public.stops SET
    name = trim(p_name), mode_to_next = p_mode_to_next, arrival = p_arrival, departure = p_departure,
    duration_label = p_duration_label, notes = p_notes, lat = p_lat, lng = p_lng,
    distance_to_next_km = p_distance_to_next_km, travel_minutes_to_next = p_travel_minutes_to_next,
    version = version + 1, updated_at = now()
  WHERE id = p_stop_id AND trip_id = p_trip_id
  RETURNING version INTO v_new;
  INSERT INTO public.activity_logs (trip_id, actor_name, action_type, summary)
  VALUES (p_trip_id, COALESCE(NULLIF(trim(p_actor_name), ''), 'Member'), 'stop_updated', 'updated stop ' || trim(p_name));
  RETURN jsonb_build_object('id', p_stop_id, 'version', v_new);
END;
$$;
