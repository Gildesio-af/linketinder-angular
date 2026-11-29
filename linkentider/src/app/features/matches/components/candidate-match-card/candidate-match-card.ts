import { DatePipe, NgOptimizedImage } from '@angular/common';
import { Component, input } from '@angular/core';
import type { CandidateMatch } from '../../models/candidate-match';

@Component({
  selector: 'app-candidate-match-card',
  imports: [DatePipe, NgOptimizedImage],
  templateUrl: './candidate-match-card.html',
  styleUrl: './candidate-match-card.css',
})
export class CandidateMatchCard {
  readonly item = input.required<CandidateMatch>();
}
