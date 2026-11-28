import { Service, inject } from '@angular/core';
import { map, of, switchMap } from 'rxjs';
import { JobsApiService } from '../../jobs/data-access/jobs-api.service';
import { CandidatesApi } from '../../candidates/data-access/candidates-api';
import type { SkillCount } from '../models/skill-count';

@Service()
export class CompanySkillsApiService {
  private readonly jobsApi = inject(JobsApiService);
  private readonly candidatesApi = inject(CandidatesApi);

  load(companyId: string, token: string) {
    return this.jobsApi.listByCompany(companyId, token).pipe(
      switchMap((jobs) => {
        const skills = new Map(jobs.flatMap((job) =>
          job.skills.map((skill) => [skill.skillId, skill.skillName] as const),
        ));
        if (skills.size === 0) return of<readonly SkillCount[]>([]);

        return this.candidatesApi.countBySkills([...skills.keys()], token).pipe(
          map((response): readonly SkillCount[] => {
            const counts = new Map(response.map((item) => [item.skillId, item.count]));
            return Array.from(skills, ([id, name]) => ({ id, name, count: counts.get(id) ?? 0 }))
              .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
          }),
        );
      }),
    );
  }
}
