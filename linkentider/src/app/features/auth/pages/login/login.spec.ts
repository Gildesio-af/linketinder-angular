import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient()],
    })
      .compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it.each([
    ['', true],
    ['12345', true],
    ['123456', false],
    ['a'.repeat(50), false],
    ['a'.repeat(51), true],
  ] as const)('updates the submit button for password %s', async (password, disabled) => {
    const page = fixture.nativeElement as HTMLElement;
    const emailInput = page.querySelector<HTMLInputElement>('#email')!;
    const passwordInput = page.querySelector<HTMLInputElement>('#password')!;
    const submitButton = page.querySelector<HTMLButtonElement>('button[type="submit"]')!;

    emailInput.value = 'candidato@example.com';
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = password;
    passwordInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(submitButton.disabled).toBe(disabled);
  });
});
