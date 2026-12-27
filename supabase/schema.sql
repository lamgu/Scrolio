-- ============================================================================
-- SCROLIO — Phase 1 Database Schema (Supabase PostgreSQL Ready)
-- Run in Supabase SQL Editor when migrating from local SQLite prototype
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  avatar_url TEXT DEFAULT '/images/scrolio-mascot.png',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'super_admin')),
  skill_level TEXT NOT NULL DEFAULT 'Beginner' CHECK (skill_level IN ('Beginner', 'Developing', 'Intermediate', 'Advanced', 'Expert')),
  total_xp INTEGER NOT NULL DEFAULT 0,
  current_streak INTEGER NOT NULL DEFAULT 0,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_language TEXT NOT NULL DEFAULT 'id' CHECK (preferred_language IN ('id', 'en')),
  gender TEXT CHECK (gender IN ('male', 'female', 'other')),
  birth_year INTEGER,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  favorite_social_media JSONB NOT NULL DEFAULT '[]'::jsonb,
  daily_social_media_duration TEXT,
  discovery_source TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.email_verification_codes (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  gender TEXT CHECK (gender IN ('male', 'female', 'other')),
  birth_year INTEGER,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_sent_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.password_reset_codes (
  email TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  code_hash TEXT,
  reset_token_hash TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_sent_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  reset_token_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Contents (Admin-authored, Admin-sorted, Admin-curated comments)
CREATE TABLE IF NOT EXISTS public.contents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  instagram_url TEXT NOT NULL,
  thumbnail_url TEXT DEFAULT '',
  creator_name TEXT NOT NULL,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  difficulty TEXT NOT NULL DEFAULT 'Beginner' CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  context TEXT NOT NULL,
  selected_comments JSONB NOT NULL DEFAULT '[]'::jsonb,
  challenge_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  xp_reward INTEGER NOT NULL DEFAULT 100,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contents_status_sort ON public.contents(status, sort_order ASC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contents_category ON public.contents(category_id);

-- 4. User Daily Quests (Phase 1 Foundation)
CREATE TABLE IF NOT EXISTS public.user_quests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  target INTEGER NOT NULL DEFAULT 1,
  xp_reward INTEGER NOT NULL DEFAULT 50,
  accent TEXT NOT NULL DEFAULT 'indigo',
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Row Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_quests ENABLE ROW LEVEL SECURITY;

-- Public/User read policy: ONLY published contents authored by an admin are visible
CREATE POLICY "Published admin contents are viewable by users"
  ON public.contents FOR SELECT
  USING (
    status = 'published'
    AND EXISTS (
      SELECT 1 FROM public.users creator
      WHERE creator.id = contents.created_by AND creator.role IN ('admin', 'super_admin')
    )
  );

-- Admin full access policy
CREATE POLICY "Admins have full access to contents"
  ON public.contents FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role IN ('admin', 'super_admin')
    )
  );

-- 5. User Progress (Independent XP per Learning Map + Authoritative Current Rank)
CREATE TABLE IF NOT EXISTS public.user_progress (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  current_level TEXT NOT NULL DEFAULT 'Beginner'
    CHECK (current_level IN ('Beginner', 'Developing', 'Intermediate', 'Advanced', 'Expert')),
  xp_understanding INTEGER NOT NULL DEFAULT 0 CHECK (xp_understanding >= 0),
  xp_analyzing INTEGER NOT NULL DEFAULT 0 CHECK (xp_analyzing >= 0),
  xp_speaking INTEGER NOT NULL DEFAULT 0 CHECK (xp_speaking >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Rank Upgrade Audit History (Prevents duplicate upgrades & tracks Rank milestones)
CREATE TABLE IF NOT EXISTS public.rank_upgrade_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  from_rank TEXT NOT NULL CHECK (from_rank IN ('Beginner', 'Developing', 'Intermediate', 'Advanced', 'Expert')),
  to_rank TEXT NOT NULL CHECK (to_rank IN ('Beginner', 'Developing', 'Intermediate', 'Advanced', 'Expert')),
  xp_understanding INTEGER NOT NULL DEFAULT 0,
  xp_analyzing INTEGER NOT NULL DEFAULT 0,
  xp_speaking INTEGER NOT NULL DEFAULT 0,
  upgraded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, from_rank, to_rank)
);

CREATE INDEX IF NOT EXISTS idx_rank_upgrade_history_user
  ON public.rank_upgrade_history(user_id, upgraded_at DESC);

ALTER TABLE public.user_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rank_upgrade_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view leaderboard progress"
  ON public.user_progress FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Users can view their own rank upgrades"
  ON public.rank_upgrade_history FOR SELECT
  USING (auth.uid() = user_id);

-- 7. Versioned Scoring Configuration (Single Source of Truth: AI Engine + How to Play)
CREATE TABLE IF NOT EXISTS public.scoring_configuration_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version_number INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  config_json JSONB NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  published_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_scoring_config_versions_status
  ON public.scoring_configuration_versions(status, version_number DESC);

-- 8. Assessment Results (Stores exact immutable Scoring Configuration version reference)
CREATE TABLE IF NOT EXISTS public.assessment_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES public.contents(id) ON DELETE CASCADE,
  competency TEXT NOT NULL CHECK (competency IN ('understanding-problems', 'analyzing-perspectives', 'speaking')),
  component_scores_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  final_score INTEGER NOT NULL DEFAULT 0,
  feedback TEXT NOT NULL DEFAULT '',
  evaluation_status TEXT NOT NULL DEFAULT 'completed',
  evaluation_source TEXT NOT NULL DEFAULT 'ai_assessment',
  model_used TEXT NOT NULL DEFAULT '',
  articulation_evaluated BOOLEAN NOT NULL DEFAULT FALSE,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  scoring_config_version_id UUID REFERENCES public.scoring_configuration_versions(id) ON DELETE SET NULL,
  scoring_config_version_number INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, competency)
);

ALTER TABLE public.scoring_configuration_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;

-- Users may ONLY read published scoring configuration (drafts & archives are hidden from non-admins)
CREATE POLICY "Users can read published scoring configuration"
  ON public.scoring_configuration_versions FOR SELECT
  USING (status = 'published');

-- Only admins & super_admins can read drafts/history and write scoring configuration
CREATE POLICY "Admins manage all scoring configuration versions"
  ON public.scoring_configuration_versions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role IN ('admin', 'super_admin')
    )
  );

CREATE POLICY "Users can read their own assessment results"
  ON public.assessment_results FOR SELECT
  USING (auth.uid() = user_id);

-- 9. XP Transactions (Distinguishes Challenge Completion vs Daily Quest XP for All)
CREATE TABLE IF NOT EXISTS public.xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  challenge_history_id TEXT,
  challenge_id TEXT NOT NULL DEFAULT '',
  map_id TEXT NOT NULL CHECK (map_id IN ('understanding-problems', 'analyzing-perspectives', 'speaking')),
  xp_earned INTEGER NOT NULL DEFAULT 0 CHECK (xp_earned >= 0),
  source TEXT NOT NULL DEFAULT 'challenge_completion' CHECK (source IN ('challenge_completion', 'daily_quest')),
  reference_id TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, source, reference_id, map_id)
);

CREATE INDEX IF NOT EXISTS idx_xp_transactions_user_source
  ON public.xp_transactions(user_id, source, created_at DESC);

-- 10. Daily Quest Templates (Admin-Managed, XP for All)
CREATE TABLE IF NOT EXISTS public.daily_quest_templates (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  activity_type TEXT NOT NULL DEFAULT 'complete_challenges' CHECK (activity_type IN ('complete_challenges', 'earn_random_map_xp')),
  target_count INTEGER NOT NULL CHECK (target_count >= 1 AND target_count <= 500),
  reward_xp_per_map INTEGER NOT NULL CHECK (reward_xp_per_map >= 1),
  accent TEXT NOT NULL DEFAULT 'indigo' CHECK (accent IN ('indigo', 'coral', 'yellow', 'mint')),
  sort_order INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'disabled')),
  start_date DATE,
  end_date DATE,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Daily Quest User Progress (Period-Snapshotted per 24h Reset in Asia/Jakarta)
CREATE TABLE IF NOT EXISTS public.daily_quest_user_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  quest_id TEXT NOT NULL,
  period_key TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  title_snapshot TEXT NOT NULL,
  description_snapshot TEXT NOT NULL,
  activity_type_snapshot TEXT NOT NULL DEFAULT 'complete_challenges',
  target_map_snapshot TEXT,
  target_count_snapshot INTEGER NOT NULL,
  reward_xp_per_map_snapshot INTEGER NOT NULL,
  accent_snapshot TEXT NOT NULL DEFAULT 'indigo',
  sort_order_snapshot INTEGER NOT NULL DEFAULT 1,
  progress_count INTEGER NOT NULL DEFAULT 0 CHECK (progress_count >= 0),
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
  reward_granted BOOLEAN NOT NULL DEFAULT FALSE,
  reward_idempotency_key TEXT UNIQUE,
  completed_at TIMESTAMPTZ,
  reward_granted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, quest_id, period_key)
);

-- 12. Daily Quest Progress Events (Deduplicates 1 Challenge per Quest per Daily Period)
CREATE TABLE IF NOT EXISTS public.daily_quest_progress_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  quest_id TEXT NOT NULL,
  period_key TEXT NOT NULL,
  challenge_id TEXT NOT NULL,
  challenge_history_id TEXT NOT NULL,
  progress_delta INTEGER NOT NULL DEFAULT 1,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, quest_id, period_key, challenge_id)
);

-- 13. Daily Quest Reward Transactions (Idempotent XP for All Audit Log)
CREATE TABLE IF NOT EXISTS public.daily_quest_reward_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  quest_id TEXT NOT NULL,
  period_key TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  xp_understanding INTEGER NOT NULL DEFAULT 0,
  xp_analyzing INTEGER NOT NULL DEFAULT 0,
  xp_speaking INTEGER NOT NULL DEFAULT 0,
  total_xp INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, quest_id, period_key)
);

ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_quest_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_quest_user_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_quest_progress_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_quest_reward_transactions ENABLE ROW LEVEL SECURITY;

-- Users can only read their own XP transactions, Daily Quest progress, and reward logs; writes are strictly server/backend-only
CREATE POLICY "Users read own xp transactions"
  ON public.xp_transactions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users read published daily quest templates"
  ON public.daily_quest_templates FOR SELECT
  USING (status = 'published');

CREATE POLICY "Admins manage all daily quest templates"
  ON public.daily_quest_templates FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role IN ('admin', 'super_admin')
    )
  );

CREATE POLICY "Users read own daily quest progress"
  ON public.daily_quest_user_progress FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users read own daily quest events"
  ON public.daily_quest_progress_events FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users read own daily quest rewards"
  ON public.daily_quest_reward_transactions FOR SELECT
  USING (auth.uid() = user_id);

-- 14. Daily Streak Days (Server-Authoritative WIB Streak Tracking)
CREATE TABLE IF NOT EXISTS public.user_streak_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  activity_date TEXT NOT NULL,
  first_challenge_id TEXT NOT NULL DEFAULT '',
  first_history_id TEXT,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, activity_date)
);

CREATE INDEX IF NOT EXISTS idx_user_streak_days_user_date
  ON public.user_streak_days(user_id, activity_date DESC);

ALTER TABLE public.user_streak_days ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own streak days"
  ON public.user_streak_days FOR SELECT
  USING (auth.uid() = user_id);
