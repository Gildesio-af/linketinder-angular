import { DatePipe, NgOptimizedImage } from '@angular/common';
import { Component, input } from '@angular/core';
import type { CompanyMatch } from '../../models/company-match';

@Component({
  selector: 'app-match-card',
  imports: [DatePipe, NgOptimizedImage],
  templateUrl: './match-card.html',
  styleUrls: ['../../../candidates/components/candidate-card/candidate-card.css', './match-card.css'],
})
export class MatchCard {
  readonly item = input.required<CompanyMatch>();
}
