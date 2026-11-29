import { NgOptimizedImage } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthSession } from '../../../../core/auth/auth-session';
@Component({
  selector: 'app-candidate-layout',
  imports: [NgOptimizedImage, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './candidate-layout.html',
  styleUrl: './candidate-layout.css',
})
export class CandidateLayout {
  readonly session = inject(AuthSession);
  private readonly router = inject(Router);
  logout(): void {
    this.session.clearSession();
    void this.router.navigateByUrl('/login');
  }
}
