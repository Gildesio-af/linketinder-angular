import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { AuthSession } from '../auth/auth-session';

type UserRole = 'ROLE_CANDIDATE' | 'ROLE_COMPANY';

// Também pode ser usado como CanActivateChildFn: consulta a sessão a cada navegação.
export function roleGuard(requiredRole: UserRole): CanActivateFn {
  return () => {
    const session = inject(AuthSession);
    const router = inject(Router);
    const payload = session.payload();

    if (!session.isAuthenticated() || !payload
      || (payload.exp !== undefined && payload.exp <= Date.now() / 1000)) {
      session.clearSession();
      return router.createUrlTree(['/login']);
    }

    if (payload.role === requiredRole) return true;

    switch (payload.role) {
      case 'ROLE_CANDIDATE':
        return router.createUrlTree(['/candidates/jobs']);
      case 'ROLE_COMPANY':
        return router.createUrlTree(['/companies', payload.sub, 'candidates']);
      default:
        session.clearSession();
        return router.createUrlTree(['/login']);
    }
  };
}
