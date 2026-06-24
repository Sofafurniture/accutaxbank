-- Bank Statement Converter — Supabase Schema
-- Run this in the Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── user_profiles ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'free_tier'
    CHECK (tier IN ('guest', 'free_tier', 'premium')),
  stripe_customer_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON public.user_profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.user_profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Service role full access on user_profiles"
  ON public.user_profiles FOR ALL
  USING (auth.role() = 'service_role');

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email, tier)
  VALUES (NEW.id, NEW.email, 'free_tier');

  INSERT INTO public.credit_ledgers (user_id, allocated_pages, used_pages, renews_at)
  VALUES (NEW.id, 5, 0, (DATE_TRUNC('month', NOW()) + INTERVAL '1 month')::TIMESTAMPTZ);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ─── credit_ledgers ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.credit_ledgers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  allocated_pages INT NOT NULL DEFAULT 5,
  used_pages INT NOT NULL DEFAULT 0,
  renews_at TIMESTAMPTZ NOT NULL DEFAULT (DATE_TRUNC('month', NOW()) + INTERVAL '1 month')::TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id)
);

ALTER TABLE public.credit_ledgers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own credits"
  ON public.credit_ledgers FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role full access on credit_ledgers"
  ON public.credit_ledgers FOR ALL
  USING (auth.role() = 'service_role');

-- ─── conversion_history ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.conversion_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  filename TEXT NOT NULL,
  pages_counted INT NOT NULL DEFAULT 1,
  format_exported TEXT NOT NULL DEFAULT 'xlsx',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.conversion_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own conversion history"
  ON public.conversion_history FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role full access on conversion_history"
  ON public.conversion_history FOR ALL
  USING (auth.role() = 'service_role');

-- ─── ip_ratelimit_logs ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.ip_ratelimit_logs (
  ip_hash TEXT PRIMARY KEY,
  last_action_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  daily_count INT NOT NULL DEFAULT 0
);

ALTER TABLE public.ip_ratelimit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on ip_ratelimit_logs"
  ON public.ip_ratelimit_logs FOR ALL
  USING (auth.role() = 'service_role');

-- ─── Helper: reset monthly credits ───────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.reset_expired_credits()
RETURNS void AS $$
BEGIN
  UPDATE public.credit_ledgers
  SET
    used_pages = 0,
    renews_at = (DATE_TRUNC('month', NOW()) + INTERVAL '1 month')::TIMESTAMPTZ,
    updated_at = NOW()
  WHERE renews_at <= NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ─── Indexes ─────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_conversion_history_user_id ON public.conversion_history(user_id);
CREATE INDEX IF NOT EXISTS idx_conversion_history_created_at ON public.conversion_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_credit_ledgers_user_id ON public.credit_ledgers(user_id);
