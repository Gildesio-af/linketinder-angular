import { NgOptimizedImage } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';
import { AuthSession } from '../../../../core/auth/auth-session';
import { CandidateCard } from '../../../candidates/components/candidate-card/candidate-card';
import type { PublicCandidate } from '../../../candidates/models/public-candidate';

@Component({
  selector: 'app-company-layout',
  imports: [
    NgOptimizedImage,
    CandidateCard,
    RouterLink,
    RouterLinkActive,
  ],
  templateUrl: './company-layout.html',
  styleUrl: './company-layout.css',
})
export class CompanyLayout {
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);

  readonly candidates = signal<readonly PublicCandidate[]>([
  {
    id: 'demo-1',
    displayName: 'Candidato #001',
    description: 'Experiência com desenvolvimento de APIs e aplicações web.',
    skills: ['Java', 'Angular', 'SQL'],
    liked: false,
  },
]);

readonly loadingCandidates = signal(false);
readonly candidatesError = signal<string | null>(null);

readonly pendingLikes = signal<ReadonlySet<string>>(new Set());

readonly likeErrors = signal<Readonly<Record<string, string>>>({});

onInterest(candidateId: string): void {
  // Etapa temporária: confirme aqui que o evento chega à página.
  // A confirmação visual de sucesso depende da resposta da API.
}

  logout(): void {
    this.session.clearSession();
    void this.router.navigateByUrl('/login');
  }
}
