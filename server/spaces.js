/**
 * X Spaces metadata lookup via X API v2
 * Note: X API does NOT expose live audio streams — browser tab capture handles audio.
 */

export function parseSpaceId(input) {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;

  const match = trimmed.match(/\/i\/spaces\/([a-zA-Z0-9]+)/);
  if (match) return match[1];
  if (/^[a-zA-Z0-9]{8,}$/.test(trimmed)) return trimmed;
  return null;
}

/**
 * @param {string} spaceIdOrUrl
 * @param {string} bearerToken
 */
export async function lookupSpace(spaceIdOrUrl, bearerToken) {
  const spaceId = parseSpaceId(spaceIdOrUrl);
  if (!spaceId) throw new Error('Invalid Spaces URL or ID');

  if (!bearerToken) {
    return {
      spaceId,
      joinUrl: `https://x.com/i/spaces/${spaceId}`,
      demo: true,
      title: 'X Space (demo — ustaw X_BEARER_TOKEN dla metadanych)',
      state: 'unknown',
    };
  }

  const fields = 'title,state,created_at,started_at,ended_at,participant_count,is_ticketed,lang';
  const expansions = 'creator_id,host_ids,speaker_ids';
  const userFields = 'name,username,profile_image_url';

  const url = `https://api.twitter.com/2/spaces/${spaceId}?space.fields=${fields}&expansions=${expansions}&user.fields=${userFields}`;

  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${bearerToken}` },
  });

  if (!resp.ok) {
    const err = await resp.text().catch(() => '');
    if (resp.status === 404) {
      return {
        spaceId,
        joinUrl: `https://x.com/i/spaces/${spaceId}`,
        state: 'ended',
        error: 'Space zakończony lub niedostępny',
      };
    }
    throw new Error(`X API ${resp.status}: ${err.slice(0, 150)}`);
  }

  const json = await resp.json();
  const space = json.data || {};
  const users = json.includes?.users || [];

  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));

  return {
    spaceId,
    joinUrl: `https://x.com/i/spaces/${spaceId}`,
    title: space.title || '(bez tytułu)',
    state: space.state || 'unknown',
    participantCount: space.participant_count,
    startedAt: space.started_at,
    lang: space.lang,
    creator: userMap[space.creator_id]
      ? `@${userMap[space.creator_id].username}`
      : space.creator_id,
    hosts: (space.host_ids || []).map((id) => userMap[id]?.username || id),
    speakers: (space.speaker_ids || []).map((id) => userMap[id]?.username || id),
    demo: false,
  };
}