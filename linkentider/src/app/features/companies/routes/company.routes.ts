import { Routes } from '@angular/router';

export const COMPANY_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../layouts/company-layout/company-layout').then((m) => m.CompanyLayout),
    children: [
      { path: '', redirectTo: 'candidates', pathMatch: 'full' },
      {
        path: 'candidates',
        loadComponent: () =>
          import('../pages/company-candidates/company-candidates').then((m) => m.CompanyCandidates),
      },
    ],
  },
];
