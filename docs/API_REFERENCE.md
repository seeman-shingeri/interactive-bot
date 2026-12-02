# VISTA REST API Reference

The VISTA backend runs on `http://localhost:3001` (proxied via Vite on `/api/*`).

---

## 1. System Health & Configuration

### `GET /api/status`
Returns server health, database metric counts, active AI provider info, and sensor privacy states.

**Response (200 OK):**
```json
{
  "status": "ok",
  "timestamp": "2026-09-27T18:00:00.000Z",
  "ai": {
    "activeProvider": "local_semantic",
    "providerName": "VISTA Local Semantic Engine",
    "hasApiKey": false,
    "maskedKey": "",
    "isOnline": true,
    "supportedFeatures": {
      "visualAnalysis": true,
      "realtimeReactions": true,
      "dialogue": true,
      "tasteLearning": true,
      "memoryControl": true
    }
  },
  "stats": {
    "totalMemories": 2,
    "totalWatched": 4,
    "positiveSignals": 5,
    "personalMemoryActive": true,
    "storageMode": "personal_memory",
    "visualAnalysisActive": true
  }
}
```

### `POST /api/config/api-key`
Securely configures or updates the Google Gemini API key on the server. Never exposed to client JS.

**Request Body:**
```json
{
  "apiKey": "AIzaSy..."
}
```

---

## 2. Companion Profile Management

### `GET /api/bot-profile`
Retrieves companion appearance, personality preset, tone, sliders, position, and voice settings.

### `PUT /api/bot-profile`
Updates companion attributes.
```json
{
  "name": "Nova",
  "personality": "Curious",
  "avatarColor": "cyan",
  "humorLevel": 4,
  "talkativeness": 3,
  "reactionFrequency": "Balanced"
}
```

---

## 3. Privacy & Sovereign Memory Controls

### `GET /api/privacy`
Returns privacy flags and active data storage mode.

### `PUT /api/privacy`
Updates sovereign privacy settings.
```json
{
  "personalMemory": true,
  "savePreferences": true,
  "learnVisualTaste": true,
  "dataStorageMode": "personal_memory",
  "visualAnalysisEnabled": true
}
```

---

## 4. Visual Taste Intelligence

### `GET /api/taste-profile`
Returns current genre/theme affinities, pacing preferences, and raw taste signals.

### `POST /api/taste-signal`
Registers a direct user rating (`like`, `love`, `dislike`, `not_interested`) or completion event.
```json
{
  "videoId": "cosmic-horizons",
  "videoTitle": "Cosmic Horizons: Deep Space Nebula",
  "signalType": "love",
  "category": "Sci-Fi & Astronomy",
  "genres": ["Sci-Fi"],
  "themes": ["Space Exploration"],
  "visualStyle": "Deep Space"
}
```

---

## 5. Explicit Memory Items

### `GET /api/memory/items`
Returns all explicit learned preference items.

### `POST /api/memory/items`
Saves an explicit preference when confirmed by user.
```json
{
  "key": "pref_neon_cyber",
  "category": "visual_style",
  "value": "Neon Cyberpunk Lighting",
  "reason": "Direct user preference confirmation in companion chat"
}
```

### `DELETE /api/memory/items/:id`
Deletes an individual learned memory item.

### `DELETE /api/memory/all`
**GDPR Sovereign Wipe**: Permanently wipes all memory items, taste signals, viewing logs, and conversation history.

---

## 6. AI Perception & Dialogue

### `POST /api/ai/analyze-frame`
Asynchronously analyzes a video keyframe canvas base64 image alongside scene context.

### `POST /api/ai/reaction`
Evaluates whether the companion should react (visually or vocally) to the current video timestamp.

### `POST /api/ai/chat`
Companion dialogue endpoint. Synthesizes current scene context, recent messages, and saved memories.
```json
{
  "userMessage": "What do you think about this scene?",
  "videoContext": {
    "videoId": "cosmic-horizons",
    "timestamp": 45,
    "currentScene": { "sceneName": "Nebula Proximity", "mood": "Wonder" }
  }
}
```

### `GET /api/ai/metrics`
Returns real-time AI cache telemetry (`totalRequests`, `cacheHits`, `hitRatePercent`, `deduplicatedInFlight`, `estimatedTokensSaved`, `cachedEntries`, and `activeProvider`).

### `POST /api/ai/cache/clear`
Flushes the server-side bounded AI response cache.

### `GET /api/chat/history` & `DELETE /api/chat/history`
Retrieves or clears the persisted companion conversation history.

---

## 7. Memory Lifecycle, History & GDPR Export

### `PUT /api/memory/items/:id`
Updates an existing memory item's value, category, or tags.

### `PATCH /api/memory/items/:id/toggle`
Toggles a memory item between active and disabled states without deleting it.

### `POST /api/memory/items/:id/confirm`
Confirms an inferred memory item, marking `isConfirmed: true` and boosting confidence.

### `GET /api/user/export`
**GDPR Data Portability**: Exports all user data (profile, privacy settings, memory items, taste signals, viewing history, visual observations, and chat history) as a single structured JSON payload.

### `GET /api/history` | `POST /api/history` | `DELETE /api/history`
Lists, records, or clears video viewing sessions.

### `GET /api/observations`
Returns recorded visual scene observations for the active user.

---

## 8. Background Task Center & Activity Logs

### `GET /api/tasks`
Lists all companion background tasks (`video_summary`, `preference_refresh`, `scene_index`, `custom_agent`).

### `POST /api/tasks`
Creates and queues a new background task.

### `PUT /api/tasks/:id`
Updates task metadata or configuration.

### Task Lifecycle Actions
- `POST /api/tasks/:id/run` — Executes a pending task immediately.
- `POST /api/tasks/:id/pause` — Pauses a running or scheduled task.
- `POST /api/tasks/:id/resume` — Resumes a paused task.
- `POST /api/tasks/:id/cancel` — Cancels a pending or running task.
- `POST /api/tasks/:id/retry` — Re-queues a failed task.

### Scheduler Endpoints
- `GET /api/tasks/scheduler/status` — Returns active scheduler state and pending job counts.
- `POST /api/tasks/scheduler/check` — Triggers an immediate scheduler evaluation tick.

### `GET /api/activities` & `DELETE /api/activities`
Retrieves or clears the companion activity audit log.

---

## 9. Distribution & Error Handling

### `GET /api/download/bot`
Downloads the self-contained standalone companion bundle (`public/vista-companion.html`).

### Standardized Error Responses
All `/api/*` endpoints return structured JSON errors:
- `400 Bad Request` — Invalid JSON body or failed runtime input validation (e.g., invalid personality preset, out-of-range 1–5 slider values, invalid `dataStorageMode`).
- `404 Not Found` — Unmatched `/api/*` route (`{ "error": "API endpoint not found" }`).
- `500 Internal Server Error` — Handled by centralized Express error middleware with internal stack traces shielded in responses.
