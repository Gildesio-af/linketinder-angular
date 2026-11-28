import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/pages/login/login').then((m) => m.Login),
  },
  {
    path: 'companies/registration',
    loadComponent: () =>
      import('./features/companies/pages/company-registration/company-registration').then(
        (m) => m.CompanyRegistration,
      ),
  },
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: 'candidates/registration',
    loadComponent: () =>
      import('./features/candidates/pages/candidate-registration/candidate-registration').then(
        (m) => m.CandidateRegistration,
      ),
  },
  {
    path: 'candidates',
    loadChildren: () =>
      import('./features/candidates/routes/candidate.routes').then((m) => m.CANDIDATE_ROUTES),
  },
  {
    path: 'companies',
    loadChildren: () =>
      import('./features/companies/routes/company.routes').then((m) => m.COMPANY_ROUTES),
  },
];
