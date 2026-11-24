import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CandidateRegistration } from './candidate-registration';

describe('CandidateRegistration', () => {
  let component: CandidateRegistration;
  let fixture: ComponentFixture<CandidateRegistration>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CandidateRegistration],
    }).compileComponents();

    fixture = TestBed.createComponent(CandidateRegistration);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
