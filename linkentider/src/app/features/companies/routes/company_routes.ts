// import { Routes } from '@angular/router';
// import { CompanyLayout } from '../layouts/company-layout/company-layout';

// export const COMPANY_ROUTES: Routes = [
//   {
//     path: '',
//     component: CompanyLayout,
//     children: [
//       {
//         path: '',
//         redirectTo: 'candidates',
//         pathMatch: 'full',
//       },
//       {
//         path: 'candidates',
//         loadComponent: () =>
//           import('../../candidates/pages/candidate-list/candidate-list')
//             .then(m => m.CandidateList),
//       },
//       {
//         path: 'matches',
//         loadComponent: () =>
//           import('../matches/pages/company-matches/company-matches')
//             .then(m => m.CompanyMatches),
//       },
//       {
//         path: 'jobs/create',
//         loadComponent: () =>
//           import('../jobs/pages/job-create/job-create')
//             .then(m => m.JobCreate),
//       },
//       {
//         path: 'jobs',
//         loadComponent: () =>
//           import('../jobs/pages/company-jobs/company-jobs')
//             .then(m => m.CompanyJobs),
//       },
//     ],
//   },
// ];
