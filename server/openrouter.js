/**
 * OpenRouter chat completion helper
 */

export async function chatCompletion({
  apiKey,
  model,
  messages,
  config,
  maxTokens = 420,
  temperature = 0.72,
  timeoutMs = 28000,
}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const baseURL = config?.openrouter?.baseURL || 'https://openrouter.ai/api/v1/chat/completions';
    const resp = await fetch(baseURL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': config?.openrouter?.referer || 'https://singularity-polska.pl',
        'X-Title': config?.openrouter?.title || 'Casimir AI Pułaski',
      },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature }),
      signal: controller.signal,
    });

    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`HTTP ${resp.status}: ${txt.slice(0, 200)}`);
    }

    const data = await resp.json();
    return (data.choices?.[0]?.message?.content || '').trim();
  } finally {
    clearTimeout(timeout);
  }
}