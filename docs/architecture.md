# Supavid architecture

Supavid turns a prompt and a visual style into a vertical short video and shows every video in a live community gallery. There is no login: each visitor gets an anonymous Supabase session.

## System overview

```mermaid
flowchart LR
  subgraph Browser["Browser (Next.js on Vercel)"]
    UI["Landing<br/>Create studio + Community gallery"]
  end

  subgraph Supabase
    Auth["Auth<br/>anonymous sessions"]
    DB[("Postgres<br/>presets · videos · video_likes · app_limits")]
    RT["Realtime<br/>changes on videos"]
    Storage[("Storage<br/>public bucket: videos")]
    subgraph Edge["Edge Functions"]
      Gen["generate-video"]
      Hook["fal-webhook"]
      Sync["sync-video"]
    end
  end

  Fal["fal.ai<br/>text-to-video queue"]

  UI -- "sign in anonymously" --> Auth
  UI -- "read presets, videos (RLS)" --> DB
  UI -- "likes, quota (RPC)" --> DB
  RT -- "new and updated videos" --> UI
  UI -- "play video files" --> Storage
  UI -- "prompt + style (JWT)" --> Gen
  UI -- "fallback status check" --> Sync
  Gen -- "check limits, insert row" --> DB
  Gen -- "submit job" --> Fal
  Fal -- "job finished" --> Hook
  Sync -- "poll job status" --> Fal
  Hook -- "copy MP4" --> Storage
  Hook -- "mark ready" --> DB
  Sync -- "copy MP4, mark ready" --> Storage
  DB --> RT
```

The fal.ai key and the webhook secret exist only as Edge Function secrets. The browser holds the publishable key and the visitor's session; it cannot write to `videos`, `presets` or `app_limits`.

## Generating a video

```mermaid
sequenceDiagram
  actor V as Visitor
  participant UI as Create studio
  participant Gen as generate-video
  participant DB as Postgres
  participant Fal as fal.ai
  participant Hook as fal-webhook
  participant St as Storage
  participant RT as Realtime

  V->>UI: pick a style, write a prompt
  UI->>Gen: prompt, preset (anonymous JWT)
  Gen->>DB: read app_limits, visitor quota, today's spend
  alt over a limit
    Gen-->>UI: error code (quota_user, budget_global, paused)
  else allowed
    Gen->>Fal: submit job with webhook URL
    Gen->>DB: insert video (status generating)
    Gen-->>UI: video row + quota
    DB-->>RT: insert event
    RT-->>UI: gallery shows "generating"
    Fal->>Hook: job result (shared secret)
    Hook->>St: upload gen/<id>.mp4
    Hook->>DB: status ready, path, cost
    DB-->>RT: update event
    RT-->>UI: player and gallery update
  end

  Note over UI,Fal: If no update arrives, the studio calls sync-video every 8 s,<br/>which checks the job on fal.ai and finalizes it the same way.
```

## Data model

```mermaid
erDiagram
  presets ||--o{ videos : "styles"
  videos ||--o{ video_likes : "receives"
  videos ||--o{ videos : "remixed into"

  presets {
    text slug PK
    text name
    text category
    text summary
    text sample_prompt
    text style_prompt "server only"
    text video_path
    text poster_path
    int sort
  }

  videos {
    uuid id PK
    uuid owner_id "anonymous user"
    text creator_name
    text prompt
    text preset_slug FK
    text status "generating | ready | failed"
    text video_path "bucket path"
    int likes "kept by trigger"
    bool is_seed
    uuid remix_of FK
    numeric cost_usd "server only"
    text fal_request_id "server only"
  }

  video_likes {
    uuid video_id PK
    uuid user_id PK
  }

  app_limits {
    bool enabled
    int per_user_limit
    numeric daily_budget_usd
  }
```

`app_limits` is edited from the Supabase dashboard to pause generation or change limits without a redeploy. Videos stuck in `generating` for more than 15 minutes are marked `failed` by a scheduled job.
