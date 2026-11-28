import { Routes } from '@angular/router';

export const COMPANY_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../layouts/company-layout/company-layout').then((m) => m.CompanyLayout),
    children: [
      { path: '', redirectTo: 'candidates', pathMatch: 'full' },
      {
        path: 'jobs',
        loadComponent: () =>
          import('../../jobs/pages/company-jobs/company-jobs').then((m) => m.CompanyJobs),
      },
      {
        path: 'jobs/create',
        loadComponent: () =>
          import('../../jobs/pages/job-create/job-create').then((m) => m.JobCreate),
      },
      {
        path: 'matches',
        loadComponent: () =>
          import('../../matches/pages/company-matches/company-matches').then(
            (m) => m.CompanyMatches,
          ),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('../pages/company-profile/company-profile').then((m) => m.CompanyProfile),
      },
      {
        path: ':companyId/candidates',
        loadComponent: () =>
          import('../pages/company-candidates/company-candidates').then((m) => m.CompanyCandidates),
      },
      {
        path: 'candidates',
        loadComponent: () =>
          import('../pages/company-candidates/company-candidates').then((m) => m.CompanyCandidates),
      },
    ],
  },
];
