-- ============================================================================
-- Supavid — 0002_claim_generation.sql (idempotent)
-- One atomic step that checks every limit and reserves the video row, so two
-- requests arriving together can never both slip past the quota or the budget.
-- Called only by the generate-video Edge Function (service role).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.claim_generation(
  p_owner uuid,
  p_creator text,
  p_prompt text,
  p_preset text,
  p_remix uuid,
  p_model text,
  p_duration int,
  p_cost numeric,
  p_endpoint text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enabled boolean;
  v_limit int;
  v_budget numeric;
  v_used int;
  v_spent numeric;
  v_preset text := p_preset;
  v_remix uuid := p_remix;
  v_id uuid;
BEGIN
  -- Serialises every claim. Released when the transaction ends.
  PERFORM pg_advisory_xact_lock(hashtext('supavid.claim_generation'));

  SELECT enabled, per_user_limit, daily_budget_usd
    INTO v_enabled, v_limit, v_budget
    FROM public.app_limits WHERE id;

  SELECT count(*)::int INTO v_used
    FROM public.videos
    WHERE owner_id = p_owner AND is_seed = false AND status <> 'failed';

  IF NOT COALESCE(v_enabled, false) THEN
    RETURN json_build_object('code', 'paused', 'used', v_used, 'limit', v_limit);
  END IF;

  IF v_used >= v_limit THEN
    RETURN json_build_object('code', 'quota_user', 'used', v_used, 'limit', v_limit);
  END IF;

  -- Shared budget over the last 24 hours. Failed videos cost nothing.
  SELECT COALESCE(sum(cost_usd), 0) INTO v_spent
    FROM public.videos
    WHERE is_seed = false AND status <> 'failed' AND created_at > now() - interval '24 hours';

  IF v_spent + p_cost > v_budget THEN
    RETURN json_build_object('code', 'budget_global', 'used', v_used, 'limit', v_limit);
  END IF;

  IF v_preset IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.presets WHERE slug = v_preset) THEN
    v_preset := NULL;
  END IF;
  IF v_remix IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.videos WHERE id = v_remix) THEN
    v_remix := NULL;
  END IF;

  INSERT INTO public.videos (owner_id, creator_name, prompt, preset_slug, remix_of, status,
                             model, duration_sec, cost_usd, fal_endpoint)
  VALUES (p_owner, p_creator, p_prompt, v_preset, v_remix, 'generating',
          p_model, p_duration, p_cost, p_endpoint)
  RETURNING id INTO v_id;

  RETURN json_build_object('code', 'ok', 'id', v_id, 'used', v_used + 1, 'limit', v_limit);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_generation(uuid, text, text, text, uuid, text, int, numeric, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_generation(uuid, text, text, text, uuid, text, int, numeric, text)
  TO service_role;
