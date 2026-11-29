import { readTokenPayload } from './token-payload';

function token(payload: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const base64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `header.${base64}.signature`;
}

describe('readTokenPayload', () => {
  it('preserva a expiração numérica quando informada', () => {
    expect(readTokenPayload(token({ sub: 'id', role: 'ROLE_CANDIDATE', exp: 123 })))
      .toEqual({ sub: 'id', role: 'ROLE_CANDIDATE', exp: 123 });
  });

  it.each(['123', null, {}])('rejeita expiração inválida %j', (exp) => {
    expect(readTokenPayload(token({ sub: 'id', role: 'ROLE_CANDIDATE', exp }))).toBeNull();
  });

  it('reads sub and role from a UTF-8 base64url payload', () => {
    expect(readTokenPayload(token({ sub: 'company-1', role: 'ROLE_COMPANY', name: 'Empresa São José' })))
      .toEqual({ sub: 'company-1', role: 'ROLE_COMPANY' });
  });

  it.each(['', 'invalid', 'a.!!!.c', 'a.b.c.d', 'a..c'])('rejects malformed token %s', (value) => {
    expect(readTokenPayload(value)).toBeNull();
  });

  it.each([null, [], {}, { sub: 1, role: 'ROLE_COMPANY' }, { sub: '', role: 'ROLE_COMPANY' }, { sub: 'id', role: null }])
    ('rejects invalid claims %j', (payload) => {
      expect(readTokenPayload(token(payload))).toBeNull();
    });
});
