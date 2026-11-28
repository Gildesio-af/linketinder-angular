import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, expand, map, reduce, switchMap, EMPTY } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { SkillCount } from '../models/skill-count';

export interface CompanyJobResponse {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly addressId: string;
  readonly publisherId: string;
  readonly skills: readonly {
    readonly skillId: string;
    readonly level: string;
    readonly skillName: string;
  }[];
}

interface SkillResponse {
  readonly id: string;
  readonly name: string;
}

interface SkillsPage {
  readonly content: readonly SkillResponse[];
  readonly page: {
    readonly number: number;
    readonly totalPages: number;
  };
}

@Service()
export class CompanyJobSkillsApi {
  private readonly http = inject(HttpClient);

  list(companyId: string, token: string): Observable<readonly SkillCount[]> {
    const headers = { Authorization: `Bearer ${token}` };
    return this.http.get<readonly CompanyJobResponse[]>(
      `${environment.apiUrl}/core/jobs/companies/${encodeURIComponent(companyId)}`,
      { headers },
    ).pipe(
      switchMap(jobs => this.listSkillsPage(0, headers).pipe(
        expand(page => page.page.number + 1 < page.page.totalPages
          ? this.listSkillsPage(page.page.number + 1, headers)
          : EMPTY),
        reduce((skills, page) => [...skills, ...page.content], [] as SkillResponse[]),
        map(skills => {
          const names = new Map(skills.map(skill => [skill.id, skill.name]));
          const counts = new Map<string, SkillCount>();
          for (const job of jobs) {
            for (const skill of new Map(job.skills.map(skill => [skill.skillId, skill])).values()) {
              const previous = counts.get(skill.skillId);
              counts.set(skill.skillId, {
                name: names.get(skill.skillId) ?? skill.skillName,
                count: (previous?.count ?? 0) + 1,
              });
            }
          }
          return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
        }),
      )),
    );
  }

  private listSkillsPage(page: number, headers: Record<string, string>): Observable<SkillsPage> {
    return this.http.get<SkillsPage>(`${environment.apiUrl}/skill/skills`, {
      headers,
      params: { page },
    });
  }
}
