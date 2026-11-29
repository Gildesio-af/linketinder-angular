export interface TokenPayload {
  readonly sub: string;
  readonly role: string;
  readonly exp?: number;
}

// Decodificar permite orientar a navegação; a assinatura é validada pelo backend.
export function readTokenPayload(token: string): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || parts.some((part) => !part)) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')),
      (character) => character.charCodeAt(0));
    const payload: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof payload !== 'object' || payload === null
      || !('sub' in payload) || typeof payload.sub !== 'string' || !payload.sub.trim()
      || !('role' in payload) || typeof payload.role !== 'string' || !payload.role.trim()) {
      return null;
    }
    if ('exp' in payload
      && (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp))) {
      return null;
    }
    return {
      sub: payload.sub,
      role: payload.role,
      ...('exp' in payload && typeof payload.exp === 'number' ? { exp: payload.exp } : {}),
    };
  } catch {
    return null;
  }
}
