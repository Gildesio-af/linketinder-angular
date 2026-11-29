import type { Routes } from '@angular/router';
export const CANDIDATE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../layouts/candidate-layout/candidate-layout').then((m) => m.CandidateLayout),
    children: [
      {
        path: 'profile',
        loadComponent: () =>
          import('../pages/candidate-profile/candidate-profile').then((m) => m.CandidateProfile),
      },
      { path: '', redirectTo: 'jobs', pathMatch: 'full' },
      {
        path: 'jobs',
        loadComponent: () =>
          import('../../jobs/pages/candidate-jobs/candidate-jobs').then((m) => m.CandidateJobs),
      },
      {
        path: 'matches',
        loadComponent: () =>
          import('../../matches/pages/candidate-matches/candidate-matches').then(
            (m) => m.CandidateMatches,
          ),
      },
    ],
  },
];
