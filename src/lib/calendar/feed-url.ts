const MAX_FEED_URL_LENGTH = 500;

function isBlockedIpv4(host: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!match) return false;
  const [a, b, c, d] = match.slice(1).map(Number);
  if ([a, b, c, d].some(n => n > 255)) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT / Tailscale
  return false;
}

function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host === '::1' || host === '::' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:')) return true;
  if (isBlockedIpv4(host)) return true;
  // Require a dot in public DNS hostnames
  if (!host.includes('.')) return true;
  return false;
}

/**
 * Validates an external read-only iCal feed URL. Normalizes `webcal://` to `https://`
 * and rejects private/loopback/link-local/CGNAT hosts to prevent SSRF.
 */
export function validateExternalFeedUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_FEED_URL_LENGTH) {
    throw new Error('Enter a valid public https:// or webcal:// calendar URL');
  }
  const normalized = trimmed.replace(/^webcal:\/\//i, 'https://');
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error('Enter a valid public https:// or webcal:// calendar URL');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only https://, http://, and webcal:// calendar URLs are supported');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Calendar feed URLs must not contain embedded credentials');
  }
  if (isBlockedHost(parsed.hostname)) {
    throw new Error('Calendar feed URL must point to a public host');
  }
  return parsed.toString();
}
