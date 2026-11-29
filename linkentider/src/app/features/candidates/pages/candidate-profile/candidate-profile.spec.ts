import { By } from '@angular/platform-browser';
import { SkillSelector } from '../../../skills/components/skill-selector/skill-selector';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { AuthSession } from '../../../../core/auth/auth-session';
import { environment } from '../../../../../environments/environment';
import { CandidateProfile } from './candidate-profile';
const url = environment.apiUrl;
const profile = {
  id: 'candidate-1',
  name: 'Ana',
  lastName: 'Silva',
  email: 'ana@example.com',
  description: 'Angular',
  birthDate: '1995-01-15',
  skills: [],
};
describe('CandidateProfile', () => {
  let fixture: ComponentFixture<CandidateProfile>;
  let http: HttpTestingController;
  let token: ReturnType<typeof signal<string | null>>;
  beforeEach(async () => {
    token = signal<string | null>('token');
    TestBed.configureTestingModule({
      imports: [CandidateProfile],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthSession,
          useValue: { token, payload: signal({ sub: 'candidate-1', role: 'ROLE_CANDIDATE' }) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CandidateProfile);
    await fixture.whenStable();
  });
  afterEach(() => http.verify());
  async function load(addressError = false) {
    const request = http.expectOne(`${url}/core/candidates/candidate-1`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer token');
    request.flush(profile);
    const addresses = http.expectOne(`${url}/core/addresses/user/candidate-1`);
    if (addressError) addresses.flush({}, { status: 500, statusText: 'Error' });
    else addresses.flush([]);
    await fixture.whenStable();
    http.expectOne(`${url}/skill/skills?page=0`).flush({ content: [], page: { number: 0, totalPages: 0, size: 20, totalElements: 0 } });
    await fixture.whenStable();
  }
  it('creates a skill, automatically selects its ID, requires a level and posts a batch', async () => {
    await load();
    const selector = fixture.debugElement.query(By.directive(SkillSelector)).componentInstance as SkillSelector;
    selector.searchModel.set({ name: 'Angular' }); selector.create();
    const create = http.expectOne(`${url}/skill/skills`);
    expect(create.request.body).toEqual({ name: 'Angular' });
    create.flush({ id: 'angular-id', name: 'Angular' });
    expect(fixture.componentInstance.selectedSkills()).toEqual([{ skillId: 'angular-id', name: 'Angular', level: '' }]);
    fixture.componentInstance.saveSkills(); http.expectNone(`${url}/skill/users/skills/batch`);
    fixture.componentInstance.selectedSkills.update(skills => skills.map(skill => ({ ...skill, level: 'ADVANCED' })));
    fixture.componentInstance.saveSkills(); fixture.componentInstance.saveSkills();
    const batch = http.expectOne(`${url}/skill/users/skills/batch`);
    expect(batch.request.method).toBe('POST');
    expect(batch.request.headers.get('Authorization')).toBe('Bearer token');
    expect(batch.request.body).toEqual([{ skillId: 'angular-id', level: 'ADVANCED' }]);
    batch.flush(null);
    expect(fixture.componentInstance.selectedSkills()).toEqual([]);
    expect(fixture.componentInstance.profile()?.skills).toEqual([{ skillId: 'angular-id', skillName: 'Angular', level: 'ADVANCED' }]);
    expect(fixture.componentInstance.skillsNotice()).toContain('sucesso');
  });
  it('keeps selected skills and levels after a batch failure and allows retry', async () => {
    await load();
    const component = fixture.componentInstance;
    component.selectedSkills.set([{ skillId: 'java', name: 'Java', level: 'BEGINNER' }]);
    component.saveSkills();
    http.expectOne(`${url}/skill/users/skills/batch`).flush({}, { status: 500, statusText: 'Error' });
    expect(component.selectedSkills()).toHaveLength(1); expect(component.savingSkills()).toBe(false); expect(component.skillsError()).toBeTruthy();
    component.saveSkills(); http.expectOne(`${url}/skill/users/skills/batch`).flush(null);
    expect(component.selectedSkills()).toEqual([]);
  });
  it('does not send already associated skills and clears selection at logout', async () => {
    await load(); const component = fixture.componentInstance;
    component.profile.set({ ...profile, skills: [{ skillId: 'java', skillName: 'Java', level: 'BEGINNER' }] });
    component.selectedSkills.set([{ skillId: 'java', name: 'Java', level: 'ADVANCED' }]);
    component.saveSkills(); http.expectNone(`${url}/skill/users/skills/batch`);
    token.set(null); await fixture.whenStable(); expect(component.selectedSkills()).toEqual([]);
  });
  it('loads profile and separate addresses without inventing a CPF', async () => {
    await load();
    expect(fixture.componentInstance.draft().cpf).toBe('');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Ana Silva');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Nenhum endereço cadastrado',
    );
  });
  it('saves to PUT without empty CPF, handles 201 and prevents duplicate writes', async () => {
    await load();
    const component = fixture.componentInstance;
    component.beginEdit();
    component.draft.update((value) => ({ ...value, name: ' Ana Maria ' }));
    component.save(new Event('submit'));
    component.save(new Event('submit'));
    const request = http.expectOne(`${url}/core/candidates`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).not.toHaveProperty('cpf');
    expect(request.request.body.name).toBe('Ana Maria');
    expect(request.request.headers.get('Authorization')).toBe('Bearer token');
    request.flush({ ...profile, name: 'Ana Maria' }, { status: 201, statusText: 'Created' });
    expect(component.notice()).toContain('sucesso');
    expect(component.editing()).toBe(false);
  });
  it('sends CPF only when supplied and retains the form on failure', async () => {
    await load();
    const component = fixture.componentInstance;
    component.beginEdit();
    component.draft.update((value) => ({ ...value, cpf: '123.456.789-00' }));
    component.save(new Event('submit'));
    const request = http.expectOne(`${url}/core/candidates`);
    expect(request.request.body.cpf).toBe('123.456.789-00');
    request.flush({}, { status: 400, statusText: 'Bad Request' });
    expect(component.editing()).toBe(true);
    expect(component.saving()).toBe(false);
    expect(component.saveError()).toBeTruthy();
  });
  it('validates names, CPF length, email and past birth date', async () => {
    await load();
    const component = fixture.componentInstance;
    for (const patch of [
      { name: '   ' },
      { lastName: 'x'.repeat(101) },
      { email: 'invalid' },
      { cpf: '1'.repeat(15) },
      { birthDate: '2999-01-01' },
    ]) {
      component.draft.set({ ...profile, cpf: '', ...patch });
      expect(component.details().invalid()).toBe(true);
      component.save(new Event('submit'));
      http.expectNone(`${url}/core/candidates`);
    }
  });
  it('preserves profile usability when addresses fail', async () => {
    await load(true);
    expect(fixture.componentInstance.profile()).toEqual(profile);
    expect(fixture.componentInstance.addressError()).toBeTruthy();
    expect(fixture.componentInstance.error()).toBe('');
  });
  it('clears personal data when the session ends', async () => {
    await load();
    token.set(null);
    await fixture.whenStable();
    expect(fixture.componentInstance.profile()).toBeNull();
    expect(fixture.componentInstance.draft().name).toBe('');
  });
  it('shows a retry action after loading failure', async () => {
    http
      .expectOne(`${url}/core/candidates/candidate-1`)
      .flush({}, { status: 500, statusText: 'Error' });
    http.match(() => true);
    await fixture.whenStable();
    expect(fixture.componentInstance.error()).toBeTruthy();
    fixture.componentInstance.load();
    await load();
    expect(fixture.componentInstance.error()).toBe('');
  });
});
