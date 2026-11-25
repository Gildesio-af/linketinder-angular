import { NgOptimizedImage } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import type { PublicCandidate } from '../../models/public-candidate';

@Component({
  selector: 'app-candidate-card',
  imports: [NgOptimizedImage],
  templateUrl: './candidate-card.html',
  styleUrl: './candidate-card.css',
})
export class CandidateCard {
  @Input({ required: true })
  candidate!: PublicCandidate;

  @Input()
  liking = false;

  @Input()
  errorMessage: string | null = null;

  @Output()
  readonly interest = new EventEmitter<string>();

  demonstrateInterest(): void {
    if (this.candidate.liked || this.liking) return;

    this.interest.emit(this.candidate.id);
  }
}
