import { TestBed } from '@angular/core/testing';
import { CandidateCard } from './candidate-card';
import type { PublicCandidate } from '../../models/public-candidate';

describe('CandidateCard', () => {
  const candidate: PublicCandidate = {
    id: 'candidate-1',
    displayName: 'Candidato #001',
    description: 'Desenvolvedora',
    skills: ['Java'],
    locations: ['SP — Brasil'],
    liked: false,
  };

  function create(liked = false, liking = false) {
    const fixture = TestBed.createComponent(CandidateCard);
    fixture.componentRef.setInput('candidate', { ...candidate, liked });
    fixture.componentRef.setInput('liking', liking);
    fixture.detectChanges();
    return fixture;
  }

  it('shows description, skills and location without personal contact details', () => {
    const fixture = create();
    expect(fixture.nativeElement.textContent).toContain('Candidato #001');
    expect(fixture.nativeElement.textContent).toContain('SP — Brasil');
    expect(fixture.nativeElement.textContent).toContain('Java');
  });

  it.each([false, true])('emits the candidate ID when toggling interest (liked: %s)', (liked) => {
    const fixture = create(liked);
    const listener = vi.fn();
    fixture.componentInstance.interest.subscribe(listener);
    fixture.nativeElement.querySelector('button').click();
    expect(listener).toHaveBeenCalledWith('candidate-1');
    expect(fixture.nativeElement.querySelector('button').getAttribute('aria-pressed')).toBe(
      String(liked),
    );
  });

  it('blocks repeated submissions while pending and announces errors', () => {
    const fixture = create(false, true);
    const listener = vi.fn();
    fixture.componentInstance.interest.subscribe(listener);
    fixture.componentInstance.demonstrateInterest();
    expect(listener).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('button').disabled).toBe(true);
    fixture.componentRef.setInput('errorMessage', 'Falha ao curtir.');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Falha ao curtir.',
    );
  });
});
