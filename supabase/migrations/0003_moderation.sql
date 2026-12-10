-- ============================================================================
-- Supavid — 0003_moderation.sql (idempotent)
-- The gallery is public, so an operator can take a video out of it:
--   UPDATE public.videos SET hidden = true WHERE id = '<video id>';
-- `hidden` is server-only: it is not granted to anon / authenticated, and a
-- hidden row is simply not returned to them. It still counts for the quota.
-- ============================================================================

ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;

DROP POLICY IF EXISTS videos_public_read ON public.videos;
CREATE POLICY videos_public_read ON public.videos
  FOR SELECT TO anon, authenticated USING (NOT hidden);

CREATE INDEX IF NOT EXISTS videos_visible_idx ON public.videos (created_at DESC) WHERE NOT hidden;
