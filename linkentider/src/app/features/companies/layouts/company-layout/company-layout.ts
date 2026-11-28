import { NgOptimizedImage } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthSession } from '../../../../core/auth/auth-session';

@Component({
  selector: 'app-company-layout',
  imports: [NgOptimizedImage, RouterOutlet, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './company-layout.html',
  styleUrl: './company-layout.css',
})
export class CompanyLayout {
  private readonly session = inject(AuthSession);
  readonly companyId = this.session.companyId;
  private readonly router = inject(Router);

  logout(): void {
    this.session.clearSession();
    void this.router.navigateByUrl('/login');
  }
}
