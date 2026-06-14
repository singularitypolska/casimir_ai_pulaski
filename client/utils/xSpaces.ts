/** Parse X / Twitter Spaces URLs */

const SPACE_ID_RE = /\/i\/spaces\/([a-zA-Z0-9]+)/;

export function parseSpacesUrl(input: string): { spaceId: string; joinUrl: string } | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;

  let url = trimmed;
  if (!url.startsWith('http')) {
    url = `https://x.com/i/spaces/${trimmed}`;
  }

  const match = url.match(SPACE_ID_RE);
  if (!match) return null;

  const spaceId = match[1];
  return {
    spaceId,
    joinUrl: `https://x.com/i/spaces/${spaceId}`,
  };
}

export function isValidSpacesId(id: string): boolean {
  return /^[a-zA-Z0-9]{8,}$/.test(id);
}