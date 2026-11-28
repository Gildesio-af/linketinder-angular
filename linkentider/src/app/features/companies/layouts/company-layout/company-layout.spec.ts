import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../../app.routes';
import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { AuthSession } from '../../../../core/auth/auth-session';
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
  it('redirects the company area to candidates and requests login without a session', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        { provide: AuthSession, useValue: { token: signal(null), companyId: signal(null) } },
      ],
    });
    const chartInit = vi
      .spyOn(SkillsChart.prototype, 'ngAfterViewInit')
      .mockImplementation(() => {});
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/companies', CompanyLayout);
    chartInit.mockRestore();

    expect(TestBed.inject(Router).url).toBe('/companies/candidates');
    expect(harness.routeNativeElement?.textContent).toContain(
      'Entre na sua conta para consultar os candidatos.',
    );
    expect(
      harness.routeNativeElement?.querySelector('a[aria-current="page"]')?.textContent,
    ).toContain('Candidatos');
  });
});
