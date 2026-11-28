import { NgOptimizedImage } from '@angular/common';
import { Component, input, output } from '@angular/core';
import type { PublicCandidate } from '../../models/public-candidate';

@Component({
  selector: 'app-candidate-card',
  imports: [NgOptimizedImage],
  templateUrl: './candidate-card.html',
  styleUrl: './candidate-card.css',
})
export class CandidateCard {
  readonly candidate = input.required<PublicCandidate>();
  readonly liking = input(false);
  readonly errorMessage = input<string | null>(null);
  readonly interest = output<string>();

  demonstrateInterest(): void {
    if (this.liking()) return;
    this.interest.emit(this.candidate().id);
  }
}
