# Casimir AI Pułaski

Real-time **Rada Pięciu** (Council of Five), answer consolidation, **X Spaces audio plug-in**, and Casimir TTS/STT.

**Repo:** https://github.com/singularitypolska/casimir_ai_pulaski

```bash
git clone git@github.com:singularitypolska/casimir_ai_pulaski.git
```

See [INTEGRATION.md](./INTEGRATION.md) for Mac / submodule setup.

## Architecture

```
Admin Console (CouncilConsole)
    │
    ├─ POST /api/cashmir/consult/stream  → SSE: advisor_start / advisor_done / session_complete
    ├─ POST /api/cashmir/consult          → batch (same engine)
    ├─ POST /api/cashmir/consolidate      → Claude merges 5 answers into one
    ├─ POST /api/cashmir/stt              → Whisper via OpenRouter (upload)
    ├─ POST /api/cashmir/tts              → ElevenLabs (existing, server)
    └─ POST /api/cashmir/broadcast        → publish chosen answer (api_server)
```

## Audio stack

| Layer | Technology | Use case |
|-------|------------|----------|
| **STT (live)** | Web Speech API (`pl-PL`) | Operator mic — zero latency, browser-native |
| **STT (upload)** | Whisper large-v3 via OpenRouter | Recorded clips, noisy environments |
| **TTS** | ElevenLabs `eleven_multilingual_v2` | Casimir voice on broadcast + preview |
| **TTS fallback** | `speechSynthesis` (browser) | When ElevenLabs unavailable |

## Interfaces

TypeScript types: `casimir_ai_pulaski/types/index.ts`

Client API: `casimir_ai_pulaski/client/api.ts`

Hooks: `useCouncil`, `useSpeech`, `useBroadcast`

## X Spaces plug-in (audio)

X API provides **metadata only** (no live audio stream). Audio is handled in the browser:

| Direction | How |
|-----------|-----|
| **Listen** | Chrome → „Podłącz kartę Spaces” → share x.com/i/spaces tab with **tab audio** → 12s chunks → Whisper STT |
| **Speak** | ElevenLabs TTS → route via VB-Cable / BlackHole / OBS as X Spaces microphone |

Endpoints:
- `GET /api/cashmir/spaces/lookup?id=` — space title, state, participants (needs `X_BEARER_TOKEN` in `.env.cashmir`)

## Admin UI

- `/admin/council` — full Council Console (streaming + consolidate + X Spaces)
- `/admin/live` — Live Decider (compact Spaces plug-in)

## Integration

```js
import { createCasimirSubmodule, createHistoryStore } from './casimir_ai_pulaski/server/index.js';

const casimirSubmodule = createCasimirSubmodule({
  getConfig: () => cashmirConfig,
  history: createHistoryStore(),
  getEnv: () => process.env,
  ttsDir: TTS_DIR,
  distTtsDir: DIST_TTS_DIR,
});

// In request handler (before legacy consult):
if (await casimirSubmodule.handle(req, res, pathname)) return;
```