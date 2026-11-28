import { Service, computed, signal } from '@angular/core';
import { readTokenPayload } from './token-payload';

@Service()
export class AuthSession {
  private readonly TOKEN_KEY = 'auth_token';

  private readonly tokenState = signal<string | null>(
    sessionStorage.getItem(this.TOKEN_KEY)
  );

  readonly token = this.tokenState.asReadonly();
  readonly payload = computed(() => {
    const token = this.tokenState();
    return token ? readTokenPayload(token) : null;
  });
  readonly companyId = computed(() => {
    const payload = this.payload();
    return payload?.role === 'ROLE_COMPANY' ? payload.sub : null;
  });

  readonly isAuthenticated = computed(
    () => !!this.tokenState()
  );

  setToken(token: string): void {
    sessionStorage.setItem(this.TOKEN_KEY, token);
    this.tokenState.set(token);
  }

  getToken(): string | null {
    return this.tokenState();
  }

  clearSession(): void {
    sessionStorage.removeItem(this.TOKEN_KEY);
    this.tokenState.set(null);
  }
}
