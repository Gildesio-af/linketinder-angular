import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../../app.routes';
import { vi } from 'vitest';
import { SkillsChart } from '../../components/skills-chart/skills-chart';
import { CompanyLayout } from './company-layout';

describe('CompanyLayout', () => {
  let component: CompanyLayout;
  let fixture: ComponentFixture<CompanyLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CompanyLayout],
      providers: [provideRouter(routes)],
    }).compileComponents();

    fixture = TestBed.createComponent(CompanyLayout);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('Company candidate navigation', () => {
  it('redirects the company area to candidates and renders the card', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const chartInit = vi
      .spyOn(SkillsChart.prototype, 'ngAfterViewInit')
      .mockImplementation(() => {});
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/companies', CompanyLayout);
    chartInit.mockRestore();

    expect(TestBed.inject(Router).url).toBe('/companies/candidates');
    expect(harness.routeNativeElement?.querySelector('app-candidate-card')?.textContent).toContain(
      'Candidato #001',
    );
    expect(
      harness.routeNativeElement?.querySelector('a[aria-current="page"]')?.textContent,
    ).toContain('Candidatos');
  });
});
