import { Component, computed, signal } from '@angular/core';
import { CandidateCard } from '../../../candidates/components/candidate-card/candidate-card';
import type { PublicCandidate } from '../../../candidates/models/public-candidate';
import { SkillsChart } from '../../components/skills-chart/skills-chart';
import type { SkillCount } from '../../models/skill-count';

@Component({
  selector: 'app-company-candidates',
  imports: [SkillsChart, CandidateCard],
  templateUrl: './company-candidates.html',
  styleUrl: './company-candidates.css',
})
export class CompanyCandidates {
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

  readonly skills = computed<readonly SkillCount[]>(() => {
    const counts = new Map<string, number>();
    for (const candidate of this.candidates()) {
      for (const skill of new Set(candidate.skills)) {
        counts.set(skill, (counts.get(skill) ?? 0) + 1);
      }
    }
    return Array.from(counts, ([name, count]) => ({ name, count })).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name),
    );
  });
}
