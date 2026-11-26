import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { CompanyCandidates } from './company-candidates';
import { SkillsChart } from '../../components/skills-chart/skills-chart';

describe('CompanyCandidates', () => {
  it('counts each skill once per candidate and updates when the list changes', () => {
    const page = new CompanyCandidates();
    const candidate = page.candidates()[0];
    page.candidates.set([
      { ...candidate, skills: ['Angular', 'Angular', 'Java'] },
      { ...candidate, id: 'demo-2', skills: ['Angular'] },
    ]);
    expect(page.skills()).toEqual([
      { name: 'Angular', count: 2 },
      { name: 'Java', count: 1 },
    ]);
    page.candidates.set([]);
    expect(page.skills()).toEqual([]);
  });

  it('shows loading, error, empty and candidate states', async () => {
    TestBed.configureTestingModule({ imports: [CompanyCandidates] });
    // Chart.js needs a real canvas; this test focuses on page state and composition.
    TestBed.overrideComponent(SkillsChart, { set: { template: '' } });
    const chartInit = vi
      .spyOn(SkillsChart.prototype, 'ngAfterViewInit')
      .mockImplementation(() => {});
    const fixture = TestBed.createComponent(CompanyCandidates);
    const page = fixture.componentInstance;
    page.loadingCandidates.set(true);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Carregando candidatos');
    page.loadingCandidates.set(false);
    page.candidatesError.set('Falha ao carregar');
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Falha ao carregar',
    );
    page.candidatesError.set(null);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('app-candidate-card').textContent).toContain(
      'Candidato #001',
    );
    expect(fixture.nativeElement.querySelector('app-skills-chart')).toBeTruthy();
    page.candidates.set([]);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Nenhum candidato disponível');
    chartInit.mockRestore();
  });
});
