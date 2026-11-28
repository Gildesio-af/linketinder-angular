import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { SkillsChart } from './skills-chart';

const chartMock = vi.hoisted(() => ({
  data: { labels: [] as string[], datasets: [{ data: [] as number[] }] },
  update: vi.fn(),
  destroy: vi.fn(),
}));
vi.mock('chart.js/auto', () => ({ default: class { constructor() { return chartMock; } } }));

describe('SkillsChart', () => {
  it('updates the chart and accessible list when input changes', async () => {
    TestBed.configureTestingModule({ imports: [SkillsChart] });
    const fixture = TestBed.createComponent(SkillsChart);
    fixture.componentRef.setInput('skills', [{ id: 'java', name: 'Java', count: 3 }]);
    await fixture.whenStable();
    expect(chartMock.data.labels).toEqual(['Java']);
    expect(chartMock.data.datasets[0].data).toEqual([3]);
    expect(fixture.nativeElement.textContent).toContain('Java: 3 candidatos');
    fixture.componentRef.setInput('skills', [{ id: 'sql', name: 'SQL', count: 0 }]);
    await fixture.whenStable();
    expect(chartMock.data.labels).toEqual(['SQL']);
    expect(chartMock.data.datasets[0].data).toEqual([0]);
    expect(fixture.nativeElement.textContent).toContain('SQL: 0 candidatos');
    fixture.destroy();
    expect(chartMock.destroy).toHaveBeenCalled();
  });

  it('shows an empty state', async () => {
    TestBed.configureTestingModule({ imports: [SkillsChart] });
    const fixture = TestBed.createComponent(SkillsChart);
    fixture.componentRef.setInput('skills', []);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Nenhuma competência encontrada');
    expect(fixture.nativeElement.querySelector('.chart-container').hidden).toBe(true);
  });
});
