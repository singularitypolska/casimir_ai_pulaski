/**
 * Direct xAI API (Grok) — OpenAI-compatible chat completions
 * https://docs.x.ai/docs/api-reference
 */

export async function xaiChatCompletion({
  apiKey,
  model,
  messages,
  maxTokens = 420,
  temperature = 0.72,
  timeoutMs = 28000,
  baseURL = 'https://api.x.ai/v1/chat/completions',
}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resp = await fetch(baseURL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature }),
      signal: controller.signal,
    });

    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`xAI HTTP ${resp.status}: ${txt.slice(0, 200)}`);
    }

    const data = await resp.json();
    return (data.choices?.[0]?.message?.content || '').trim();
  } finally {
    clearTimeout(timeout);
  }
}

/** Map OpenRouter-style model id to xAI direct model name */
export function resolveXaiModel(adv, config) {
  if (adv.xaiModel) return adv.xaiModel;
  if (config.xai?.model) return config.xai.model;
  return 'grok-4-0709';
}