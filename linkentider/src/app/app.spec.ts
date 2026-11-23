import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient()],
    });
  });

  it.each(['/', '/login'])('renders the login page when opening %s', async (url) => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    fixture.detectChanges();
    await router.navigateByUrl(url);
    await fixture.whenStable();

    const app = fixture.nativeElement as HTMLElement;
    expect(router.url).toBe('/login');
    expect(app.querySelector('app-login form')).not.toBeNull();
  });
});
