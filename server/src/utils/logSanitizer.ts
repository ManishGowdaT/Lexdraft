const SENSITIVE_QUERY_KEY = /(?:token|secret|password|passwd|authorization|auth|credential|api[-_]?key|signature|reset|verification|invite|code|otp|session|jwt|nonce|state)/i;
const SENSITIVE_PATH_TOKEN = /((?:\/signatures\/signer|\/signer|\/invitations\/(?:validate|accept)|\/(?:reset-password|password-reset)(?:\/validate)?|\/verify-email|\/email-verification|\/verification|\/client-actions\/(?:review|approve|reject|delivery\/status)|\/client\/intake-drafts|\/client\/requests)\/)([^/?#]+)/gi;
const SENSITIVE_EXTRACTION_ROUTE = /(\/(?:partner|lawyer)\/)([^/?#]+)(\/document-extractions)/gi;
const LONG_OPAQUE_SEGMENT = /\/([A-Za-z0-9_-]{40,})(?=\/|[?#]|$)/g;

/** Redacts bearer-like route segments and sensitive query values without changing ordinary route IDs. */
export function sanitizeRequestUrl(rawUrl: string): string {
  const source = String(rawUrl || '/');
  const hashIndex = source.indexOf('#');
  const withoutHash = hashIndex >= 0 ? source.slice(0, hashIndex) : source;
  const queryIndex = withoutHash.indexOf('?');
  let pathname = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
  const query = queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : '';

  pathname = pathname.replace(SENSITIVE_EXTRACTION_ROUTE, '$1[redacted]$3');
  pathname = pathname.replace(SENSITIVE_PATH_TOKEN, '$1[redacted]');
  pathname = pathname.replace(LONG_OPAQUE_SEGMENT, '/[redacted]');

  if (!query) return pathname || '/';
  const safeQuery = new URLSearchParams(query);
  for (const key of [...safeQuery.keys()]) {
    if (SENSITIVE_QUERY_KEY.test(key)) safeQuery.set(key, '[redacted]');
  }
  const serialized = safeQuery.toString();
  return serialized ? `${pathname || '/'}?${serialized}` : pathname || '/';
}

const URL_PATTERN = /https?:\/\/[^\s"'<>]+/gi;
const BEARER_PATTERN = /\b(Bearer)\s+[^\s,;"']+/gi;
const CREDENTIAL_FIELD_PATTERN = /((?:authorization|proxy-authorization|cookie|set-cookie|x-?(?:api[-_]?key|auth(?:orization)?|access[-_]?token|refresh[-_]?token)|(?:access[-_]?token|refresh[-_]?token|token|secret|password|passwd|api[-_]?key|client[-_]?secret))\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi;
const OPAQUE_VALUE_PATTERN = /\b[A-Fa-f0-9]{48,}\b/g;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;

/** Sanitizes arbitrary error messages/stacks before they enter application logs. */
export function sanitizeLogText(value: string): string {
  return String(value)
    .replace(SENSITIVE_PATH_TOKEN, '$1[redacted]')
    .replace(URL_PATTERN, (url) => {
      try {
        const parsed = new URL(url);
        parsed.pathname = sanitizeRequestUrl(parsed.pathname);
        for (const key of [...parsed.searchParams.keys()]) {
          if (SENSITIVE_QUERY_KEY.test(key)) parsed.searchParams.set(key, '[redacted]');
        }
        parsed.username = '';
        parsed.password = '';
        parsed.hash = '';
        return parsed.toString();
      } catch {
        return '[redacted-url]';
      }
    })
    .replace(BEARER_PATTERN, '$1 [redacted]')
    .replace(CREDENTIAL_FIELD_PATTERN, '$1[redacted]')
    .replace(JWT_PATTERN, '[redacted]')
    .replace(OPAQUE_VALUE_PATTERN, '[redacted]');
}

/** Recursively sanitizes Winston metadata, including nested Error/stack values. */
export function sanitizeLogValue(value: unknown, key = ''): unknown {
  if (/(?:token|secret|password|passwd|authorization|cookie|credential|api[-_]?key)/i.test(key)) return '[redacted]';
  if (value instanceof Error) {
    return {
      name: value.name,
      message: sanitizeLogText(value.message),
      ...(value.stack ? { stack: sanitizeLogText(value.stack) } : {}),
    };
  }
  if (typeof value === 'string') return sanitizeLogText(value);
  if (Array.isArray(value)) return value.map((item) => sanitizeLogValue(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([entryKey, entryValue]) => [
      entryKey,
      sanitizeLogValue(entryValue, entryKey),
    ]));
  }
  return value;
}
