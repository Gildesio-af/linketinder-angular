import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../../../../environments/environment';
import { SkillSelector } from './skill-selector';

const angular = { id: 'angular', name: 'Angular' };
const response = (content = [angular], number = 0, totalPages = 1) => ({
  content,
  page: { number, size: 1, totalElements: totalPages, totalPages },
});

describe('SkillSelector', () => {
  let fixture: ComponentFixture<SkillSelector>;
  let http: HttpTestingController;
  const base = environment.apiUrl;
  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [SkillSelector],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SkillSelector);
    fixture.componentRef.setInput('token', 'test-token');
    fixture.detectChanges();
    await fixture.whenStable();
  });
  afterEach(() => http.verify());

  function load(totalPages = 1) {
    const request = http.expectOne(`${base}/skill/skills?page=0`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer test-token');
    request.flush(response([angular], 0, totalPages));
    fixture.detectChanges();
  }

  it('loads catalog pages without losing selected skills or levels', async () => {
    load(2);
    fixture.componentInstance.add(angular);
    fixture.detectChanges();
    const select = fixture.nativeElement.querySelector('select');
    select.value = 'ADVANCED';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.componentInstance.changePage(1);
    fixture.detectChanges();
    await fixture.whenStable();
    http
      .expectOne(`${base}/skill/skills?page=1`)
      .flush(response([{ id: 'java', name: 'Java' }], 1, 2));
    fixture.detectChanges();
    expect(fixture.componentInstance.selected()).toEqual([
      { skillId: 'angular', name: 'Angular', level: 'ADVANCED' },
    ]);
    expect(fixture.nativeElement.textContent).toContain('Página 2 de 2');
  });

  it('prevents duplicate selections and protects confirmed associations', () => {
    load();
    fixture.componentInstance.add(angular);
    fixture.componentInstance.add(angular);
    expect(fixture.componentInstance.selected().length).toBe(1);
    fixture.componentRef.setInput('lockedIds', new Set(['angular']));
    fixture.detectChanges();
    fixture.componentInstance.remove('angular');
    expect(fixture.componentInstance.selected().length).toBe(1);
    expect(fixture.nativeElement.querySelector('select').disabled).toBe(true);
  });

  it('searches the exact encoded name and treats a 404 as not found', async () => {
    load();
    fixture.componentInstance.searchModel.set({ name: '  C++  ' });
    fixture.componentInstance.search(new Event('submit'));
    fixture.detectChanges();
    await fixture.whenStable();
    const request = http.expectOne(`${base}/skills/skills/name/C%2B%2B`);
    expect(request.request.method).toBe('GET');
    request.flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Nenhuma competência encontrada com esse nome exato',
    );
    expect(fixture.componentInstance.error()).toBeNull();
  });

  it('creates a skill using name, selects it and emits busy state', async () => {
    load();
    const busy = vi.fn();
    fixture.componentInstance.busyChange.subscribe(busy);
    fixture.componentInstance.searchModel.set({ name: '  TypeScript  ' });
    fixture.componentInstance.create();
    fixture.componentInstance.create();
    const request = http.expectOne(`${base}/skill/skills`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'TypeScript' });
    request.flush({ id: 'ts', name: 'TypeScript' }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    await fixture.whenStable();
    http.expectNone(`${base}/skills/skills/name/TypeScript`);
    expect(fixture.componentInstance.results()).toEqual([{ id: 'ts', name: 'TypeScript' }]);
    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.selected()).toEqual([
      { skillId: 'ts', name: 'TypeScript', level: '' },
    ]);
    expect(busy.mock.calls).toEqual([[true], [false]]);
  });

  it('replaces a not-found search with the created skill without searching again', async () => {
    load();
    fixture.componentInstance.searchModel.set({ name: 'TypeScript' });
    fixture.componentInstance.search(new Event('submit'));
    fixture.detectChanges();
    await fixture.whenStable();
    http
      .expectOne(`${base}/skills/skills/name/TypeScript`)
      .flush({}, { status: 404, statusText: 'Not Found' });
    fixture.componentInstance.create();
    http
      .expectOne(`${base}/skill/skills`)
      .flush({ id: 'ts', name: 'TypeScript' }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    await fixture.whenStable();
    http.expectNone(`${base}/skills/skills/name/TypeScript`);
    expect(fixture.componentInstance.notFound()).toBe(false);
    expect(fixture.nativeElement.textContent).not.toContain('Nenhuma competência encontrada');
    expect(fixture.componentInstance.selected()[0].skillId).toBe('ts');
    fixture.componentInstance.browse();
    fixture.detectChanges();
    await fixture.whenStable();
    http.expectOne(`${base}/skill/skills?page=0`).flush(response());
    expect(fixture.componentInstance.results()).toEqual([angular]);
  });

  it('cancels an older pending search when creation succeeds', async () => {
    load();
    fixture.componentInstance.searchModel.set({ name: 'TypeScript' });
    fixture.componentInstance.search(new Event('submit'));
    fixture.detectChanges();
    await fixture.whenStable();
    const search = http.expectOne(`${base}/skills/skills/name/TypeScript`);
    fixture.componentInstance.create();
    http
      .expectOne(`${base}/skill/skills`)
      .flush({ id: 'ts', name: 'TypeScript' }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(search.cancelled).toBe(true);
    expect(fixture.componentInstance.results()).toEqual([{ id: 'ts', name: 'TypeScript' }]);
    expect(fixture.componentInstance.error()).toBeNull();
  });

  it('handles a 409 on creation without inserting a duplicate', () => {
    load();
    fixture.componentInstance.searchModel.set({ name: 'Angular' });
    fixture.componentInstance.create();
    http.expectOne(`${base}/skill/skills`).flush({}, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Essa competência já existe');
    expect(fixture.componentInstance.selected()).toEqual([]);
    expect(fixture.componentInstance.creating()).toBe(false);
  });

  it('supports retry after catalog failures and handles an empty catalog', () => {
    http.expectOne(`${base}/skill/skills?page=0`).flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível consultar');
    fixture.componentInstance.retry();
    http.expectOne(`${base}/skill/skills?page=0`).flush(response([], 0, 0));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nenhuma competência disponível');
  });

  it('cancels obsolete searches and ignores their results', async () => {
    load();
    fixture.componentInstance.searchModel.set({ name: 'Java' });
    fixture.componentInstance.search(new Event('submit'));
    fixture.detectChanges();
    await fixture.whenStable();
    const first = http.expectOne(`${base}/skills/skills/name/Java`);
    fixture.componentInstance.searchModel.set({ name: 'Angular' });
    fixture.componentInstance.search(new Event('submit'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(first.cancelled).toBe(true);
    http.expectOne(`${base}/skills/skills/name/Angular`).flush(angular);
    expect(fixture.componentInstance.results()).toEqual([angular]);
  });
  it('prevents adding skills already associated with the job', () => {
    load();
    fixture.componentRef.setInput('excludedIds', new Set([angular.id]));
    fixture.detectChanges();
    fixture.componentInstance.add(angular);
    expect(fixture.componentInstance.selected()).toEqual([]);
    const button = fixture.nativeElement.querySelector('button[aria-label="Adicionar Angular"]');
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Já vinculada');
  });
});
