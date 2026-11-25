import { Component, inject } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { AuthSession } from '../../../../core/auth/auth-session';
import { SkillsChart } from '../../components/skills-chart/skills-chart';

@Component({
  selector: 'app-company-layout',
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet
  ],
  templateUrl: './company-layout.html',
  styleUrl: './company-layout.css',
})
export class CompanyLayout {
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);

  logout(): void {
    this.session.clearSession();
    void this.router.navigateByUrl('/login');
  }
}
