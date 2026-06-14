# Integration guide

## Standalone checkout (Mac — X Spaces plug-in)

```bash
git clone git@github.com:singularitypolska/casimir_ai_pulaski.git
cd casimir_ai_pulaski
```

Use the **client** in any React 18 app:

```tsx
import { CouncilConsole } from './client';
// or from npm path after linking: import { CouncilConsole } from 'casimir-ai-pulaski/client';

<CouncilConsole isDark={true} />
```

Env vars for the API backend (copy `.env.example` → your host app's `.env.cashmir`):

| Variable | Purpose |
|----------|---------|
| `OPENROUTER_API_KEY` | GPT, Claude, Gemini, Llama + Whisper STT |
| `XAI_API_KEY` | Direct Grok (grok slot) |
| `ELEVENLABS_API_KEY` | Casimir TTS |
| `X_BEARER_TOKEN` | X Spaces metadata (optional) |

## As git submodule (singularity-react)

```bash
git submodule update --init --recursive
```

Path: `casimir_ai_pulaski/` at repo root.

## X Spaces on Mac (Chrome)

1. Open `/admin/council` on the host app
2. Paste Space URL → **Połącz**
3. **Podłącz kartę Spaces** → share the x.com tab with **tab audio**
4. Transcript → **→ Rada** → pick answer → **Odsłuchaj (TTS)**
5. Route TTS to Space mic via **BlackHole** (Mac) or VB-Cable

[BlackHole](https://existential.audio/blackhole/) is the usual Mac virtual audio device for Spaces.