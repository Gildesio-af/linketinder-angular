import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthSession } from '../../../../core/auth/auth-session';
import { environment } from '../../../../../environments/environment';
import { CompanyJobs } from './company-jobs';

const job = {
  id: 'job-1',
  name: 'Angular',
  description: 'Criar aplicações',
  addressId: 'address-1',
  publisherId: 'company-1',
  skills: [],
};
const page = (content: readonly (typeof job)[], number = 0, totalPages = 1) => ({
  content,
  page: { number, totalPages, totalElements: content.length, size: 20 },
});

describe('CompanyJobs', () => {
  let fixture: ComponentFixture<CompanyJobs>;
  let http: HttpTestingController;
  let token: ReturnType<typeof signal<string | null>>;
  const base = environment.apiUrl;
  beforeEach(async () => {
    token = signal<string | null>('token');
    TestBed.configureTestingModule({
      imports: [CompanyJobs],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthSession, useValue: { token, companyId: signal('company-1') } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CompanyJobs);
    fixture.detectChanges();
    await fixture.whenStable();
  });
  afterEach(() => http.verify());
  function load() {
    http.expectOne(`${base}/core/jobs/companies/company-1?page=0`).flush(page([job]));
    fixture.detectChanges();
  }
  function edit() {
    fixture.componentInstance.edit(job);
    http.expectOne(`${base}/core/addresses/user/company-1`).flush([]);
    fixture.detectChanges();
    http.expectOne(`${base}/skill/skills?page=0`).flush(page([]));
  }
  it('shows loading and collects every page into cards', () => {
    expect(fixture.nativeElement.textContent).toContain('Carregando suas vagas');
    const first = http.expectOne(`${base}/core/jobs/companies/company-1?page=0`);
    expect(first.request.headers.get('Authorization')).toBe('Bearer token');
    first.flush(page([job], 0, 2));
    http
      .expectOne(`${base}/core/jobs/companies/company-1?page=1`)
      .flush(page([{ ...job, id: 'job-2', name: 'Java' }], 1, 2));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('article').length).toBe(2);
  });
  it('shows an empty state', () => {
    http.expectOne(`${base}/core/jobs/companies/company-1?page=0`).flush(page([]));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nenhuma vaga publicada');
  });
  it('recovers from a listing failure', () => {
    http
      .expectOne(`${base}/core/jobs/companies/company-1?page=0`)
      .flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar');
    fixture.componentInstance.retry();
    load();
    expect(fixture.nativeElement.querySelectorAll('article').length).toBe(1);
  });
  it('prefills all fields, preserves the current address and sends only update fields', () => {
    load();
    edit();
    expect(fixture.componentInstance.draft()).toEqual({
      name: job.name,
      description: job.description,
      addressId: job.addressId,
    });
    fixture.componentInstance.draft.update((value) => ({ ...value, name: 'Angular sênior' }));
    fixture.componentInstance.save(new Event('submit'));
    fixture.componentInstance.save(new Event('submit'));
    const request = http.expectOne(`${base}/core/jobs/job-1`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.headers.get('Authorization')).toBe('Bearer token');
    expect(request.request.body).toEqual({
      name: 'Angular sênior',
      description: job.description,
      addressId: job.addressId,
    });
    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Angular sênior');
    expect(fixture.componentInstance.editing()).toBeNull();
  });
  it('rejects blank and overlong fields', () => {
    load();
    edit();
    for (const name of ['   ', 'x'.repeat(101)]) {
      fixture.componentInstance.draft.update((value) => ({ ...value, name }));
      fixture.componentInstance.save(new Event('submit'));
      expect(fixture.componentInstance.details().invalid()).toBe(true);
    }
    http.expectNone(`${base}/core/jobs/job-1`);
  });
  it('selects a newly created address and preserves the draft after update failure', () => {
    load();
    edit();
    fixture.componentInstance.addressCreated({
      id: 'new-address',
      userId: 'company-1',
      street: 'Rua',
      number: '1',
      complement: '',
      cep: '',
      neighborhood: '',
      city: '',
      state: '',
      countryId: '',
      countryName: '',
      countryCode: '',
    });
    fixture.componentInstance.save(new Event('submit'));
    const request = http.expectOne(`${base}/core/jobs/job-1`);
    expect(request.request.body.addressId).toBe('new-address');
    request.flush({}, { status: 500, statusText: 'Error' });
    expect(fixture.componentInstance.editing()?.id).toBe(job.id);
    expect(fixture.componentInstance.busy()).toBe(false);
    expect(fixture.componentInstance.actionError()).toContain('Não foi possível atualizar');
  });
  it('requires confirmation and retains the card after a delete failure, allowing retry', () => {
    load();
    fixture.componentInstance.remove(job);
    http.expectNone(`${base}/core/jobs/job-1`);
    fixture.componentInstance.confirmDelete(job);
    fixture.componentInstance.remove(job);
    http.expectOne(`${base}/core/jobs/job-1`).flush({}, { status: 500, statusText: 'Error' });
    expect(fixture.componentInstance.jobs().length).toBe(1);
    fixture.componentInstance.remove(job);
    const request = http.expectOne(`${base}/core/jobs/job-1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(fixture.componentInstance.jobs()).toEqual([]);
  });
  it('cancels pending changes when the session ends', async () => {
    load();
    edit();
    fixture.componentInstance.save(new Event('submit'));
    const request = http.expectOne(`${base}/core/jobs/job-1`);
    token.set(null);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(request.cancelled).toBe(true);
    expect(fixture.componentInstance.editing()).toBeNull();
    expect(fixture.componentInstance.jobs()).toEqual([]);
  });
  it('adds selected skills with levels and updates the card only after confirmation', () => {
    load();
    edit();
    const component = fixture.componentInstance;
    component.selectedSkills.set([{ skillId: 'angular', name: 'Angular', level: 'ADVANCED' }]);
    component.saveSkills();
    component.saveSkills();
    const request = http.expectOne(`${base}/skill/jobs/job-1/skills`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ skillId: 'angular', level: 'ADVANCED' });
    expect(request.request.headers.get('Authorization')).toBe('Bearer token');
    expect(component.editing()?.skills).toEqual([]);
    request.flush(null);
    expect(component.selectedSkills()).toEqual([]);
    expect(component.jobs()[0].skills).toEqual([
      { skillId: 'angular', skillName: 'Angular', level: 'ADVANCED' },
    ]);
    expect(component.associatedIds().has('angular')).toBe(true);
  });

  it('keeps confirmed additions and retries only failed skills', () => {
    load();
    edit();
    const component = fixture.componentInstance;
    component.selectedSkills.set([
      { skillId: 'angular', name: 'Angular', level: 'ADVANCED' },
      { skillId: 'java', name: 'Java', level: 'BEGINNER' },
    ]);
    component.saveSkills();
    http.expectOne(`${base}/skill/jobs/job-1/skills`).flush(null);
    http
      .expectOne(`${base}/skill/jobs/job-1/skills`)
      .flush({}, { status: 500, statusText: 'Error' });
    expect(component.jobs()[0].skills.length).toBe(1);
    expect(component.selectedSkills().map((skill) => skill.skillId)).toEqual(['java']);
    expect(component.skillsError()).toContain('já confirmadas');
    component.saveSkills();
    const retry = http.expectOne(`${base}/skill/jobs/job-1/skills`);
    expect(retry.request.body.skillId).toBe('java');
    retry.flush(null);
    expect(component.jobs()[0].skills.length).toBe(2);
  });

  it('requires a level before adding a skill', () => {
    load();
    edit();
    fixture.componentInstance.selectedSkills.set([
      { skillId: 'angular', name: 'Angular', level: '' },
    ]);
    fixture.componentInstance.saveSkills();
    http.expectNone(`${base}/skill/jobs/job-1/skills`);
    fixture.detectChanges();
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (item: HTMLButtonElement) =>
        item.textContent?.includes('Adicionar competências selecionadas'),
    );
    expect(button.disabled).toBe(true);
  });

  it('keeps skills on removal error and removes them after a successful DELETE', () => {
    load();
    edit();
    const component = fixture.componentInstance;
    component.selectedSkills.set([{ skillId: 'angular', name: 'Angular', level: 'ADVANCED' }]);
    component.saveSkills();
    http.expectOne(`${base}/skill/jobs/job-1/skills`).flush(null);
    component.removeSkill('angular');
    const failed = http.expectOne(`${base}/skill/jobs/job-1/skills/angular`);
    expect(failed.request.method).toBe('DELETE');
    expect(failed.request.headers.get('Authorization')).toBe('Bearer token');
    failed.flush({}, { status: 500, statusText: 'Error' });
    expect(component.editing()?.skills.length).toBe(1);
    component.removeSkill('angular');
    http.expectOne(`${base}/skill/jobs/job-1/skills/angular`).flush(null);
    expect(component.editing()?.skills).toEqual([]);
    expect(component.jobs()[0].skills).toEqual([]);
    expect(component.associatedIds().has('angular')).toBe(false);
  });
});
