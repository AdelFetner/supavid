-- ============================================================================
-- Supavid — 0001_init.sql (idempotent)
-- Prompt -> vertical short video, with a live community gallery.
-- ============================================================================

-- 1. Tables -------------------------------------------------------------------

-- A visual style a prompt can be rendered in.
CREATE TABLE IF NOT EXISTS public.presets (
  slug text PRIMARY KEY,
  name text NOT NULL,
  category text NOT NULL,
  summary text NOT NULL DEFAULT '',
  sample_prompt text NOT NULL DEFAULT '',
  -- Server-side only: the style description prepended to the visitor's prompt.
  style_prompt text NOT NULL DEFAULT '',
  video_path text NULL,
  poster_path text NULL,
  sort int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  owner_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  creator_name text NOT NULL DEFAULT 'anon',
  prompt text NOT NULL,
  preset_slug text NULL REFERENCES public.presets(slug) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'generating' CHECK (status IN ('generating', 'ready', 'failed')),
  model text NOT NULL DEFAULT '',
  duration_sec int NOT NULL DEFAULT 0,
  video_path text NULL,
  poster_path text NULL,
  error text NULL,
  likes int NOT NULL DEFAULT 0,
  is_seed boolean NOT NULL DEFAULT false,
  remix_of uuid NULL REFERENCES public.videos(id) ON DELETE SET NULL,
  -- Server-only columns (never granted to anon / authenticated).
  fal_request_id text NULL,
  fal_endpoint text NULL,
  fal_status_url text NULL,
  fal_response_url text NULL,
  cost_usd numeric(10, 4) NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS videos_created_idx ON public.videos (created_at DESC);
CREATE INDEX IF NOT EXISTS videos_owner_idx ON public.videos (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS videos_status_idx ON public.videos (status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS videos_seed_unique_idx ON public.videos (preset_slug) WHERE is_seed;

CREATE TABLE IF NOT EXISTS public.video_likes (
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (video_id, user_id)
);

-- One row of runtime limits, edited from the dashboard.
CREATE TABLE IF NOT EXISTS public.app_limits (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled boolean NOT NULL DEFAULT true,
  per_user_limit int NOT NULL DEFAULT 2,
  daily_budget_usd numeric(10, 2) NOT NULL DEFAULT 15
);
INSERT INTO public.app_limits (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

-- 2. Triggers -----------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.videos_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS videos_touch_updated_at ON public.videos;
CREATE TRIGGER videos_touch_updated_at
  BEFORE UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.videos_touch_updated_at();

CREATE OR REPLACE FUNCTION public.video_likes_sync_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.videos SET likes = likes + 1 WHERE id = NEW.video_id;
    RETURN NEW;
  END IF;
  UPDATE public.videos SET likes = GREATEST(likes - 1, 0) WHERE id = OLD.video_id;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS video_likes_sync_count ON public.video_likes;
CREATE TRIGGER video_likes_sync_count
  AFTER INSERT OR DELETE ON public.video_likes
  FOR EACH ROW EXECUTE FUNCTION public.video_likes_sync_count();

-- 3. RPCs ---------------------------------------------------------------------

-- How many generations the calling visitor has used, and the current per-person limit.
CREATE OR REPLACE FUNCTION public.quota_status()
RETURNS json
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT json_build_object(
    'used', (
      SELECT count(*)::int FROM public.videos v
      WHERE auth.uid() IS NOT NULL
        AND v.owner_id = auth.uid()
        AND v.is_seed = false
        AND v.status <> 'failed'
    ),
    'limit', (SELECT per_user_limit FROM public.app_limits WHERE id)
  );
$$;

CREATE OR REPLACE FUNCTION public.toggle_like(p_video_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_liked boolean;
  v_likes int;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = '28000';
  END IF;

  DELETE FROM public.video_likes WHERE video_id = p_video_id AND user_id = v_user;
  IF FOUND THEN
    v_liked := false;
  ELSE
    INSERT INTO public.video_likes (video_id, user_id) VALUES (p_video_id, v_user);
    v_liked := true;
  END IF;

  SELECT likes INTO v_likes FROM public.videos WHERE id = p_video_id;
  RETURN json_build_object('liked', v_liked, 'likes', COALESCE(v_likes, 0));
END;
$$;

REVOKE ALL ON FUNCTION public.quota_status() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.toggle_like(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.quota_status() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.toggle_like(uuid) TO authenticated, service_role;

-- 4. Row Level Security and column privileges --------------------------------

ALTER TABLE public.presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS presets_public_read ON public.presets;
CREATE POLICY presets_public_read ON public.presets
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS videos_public_read ON public.videos;
CREATE POLICY videos_public_read ON public.videos
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS video_likes_read_own ON public.video_likes;
CREATE POLICY video_likes_read_own ON public.video_likes
  FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS video_likes_insert_own ON public.video_likes;
CREATE POLICY video_likes_insert_own ON public.video_likes
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS video_likes_delete_own ON public.video_likes;
CREATE POLICY video_likes_delete_own ON public.video_likes
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- No policies on app_limits: only the service role (Edge Functions) and the dashboard read it.

-- Clients never write videos or presets, and never see the server-only columns.
REVOKE ALL ON public.presets FROM anon, authenticated;
REVOKE ALL ON public.videos FROM anon, authenticated;
REVOKE ALL ON public.app_limits FROM anon, authenticated;
REVOKE ALL ON public.video_likes FROM anon, authenticated;

GRANT SELECT (slug, name, category, summary, sample_prompt, video_path, poster_path, sort)
  ON public.presets TO anon, authenticated;

GRANT SELECT (id, created_at, owner_id, creator_name, prompt, preset_slug, status, model, duration_sec,
              video_path, poster_path, error, likes, is_seed, remix_of)
  ON public.videos TO anon, authenticated;

GRANT SELECT, INSERT, DELETE ON public.video_likes TO authenticated;

GRANT ALL ON public.presets, public.videos, public.video_likes, public.app_limits TO service_role;

-- 5. Realtime -----------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'videos'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.videos;
  END IF;
END $$;

-- 6. Storage ------------------------------------------------------------------

-- Public bucket. No storage policies are created: only the service role uploads.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'videos', 'videos', true, 52428800,
  ARRAY['video/mp4', 'video/webm', 'image/jpeg', 'image/webp', 'image/png']
)
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 7. Housekeeping -------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.fail_stuck_videos()
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int;
BEGIN
  UPDATE public.videos
  SET status = 'failed', error = 'The video took too long to generate. Try again.'
  WHERE status = 'generating' AND created_at < now() - interval '15 minutes';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.fail_stuck_videos() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fail_stuck_videos() TO service_role;

-- Every 5 minutes, when pg_cron is available on the project.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  PERFORM cron.schedule('supavid-fail-stuck-videos', '*/5 * * * *', 'SELECT public.fail_stuck_videos();');
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron not available, skipping the stuck-video job: %', SQLERRM;
END $$;
