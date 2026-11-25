import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import Chart from 'chart.js/auto';
import type { SkillCount } from '../../models/skill-count';

@Component({
  selector: 'app-skills-chart',
  standalone: true,
  templateUrl: './skills-chart.html',
  styleUrl: './skills-chart.css',
})
export class SkillsChart
  implements AfterViewInit, OnChanges, OnDestroy
{
  @Input({ required: true })
  skills: readonly SkillCount[] = [];

  @ViewChild('chartCanvas')
  private chartCanvas!: ElementRef<HTMLCanvasElement>;

  private chart?: Chart<'bar', number[], string>;

  private readonly colors = [
    '#006C49',
    '#4DE59C',
    '#8BE9B6',
    '#B4E3C9',
    '#C5D6CD',
  ];

  ngAfterViewInit(): void {
    this.chart = new Chart(this.chartCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels: [],
        datasets: [
          {
            label: 'Candidatos',
            data: [],
            backgroundColor: this.colors,
            borderRadius: 6,
            borderSkipped: 'bottom',
            maxBarThickness: 80,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1F2937',
            padding: 12,
            cornerRadius: 8,
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: '#4B5563',
              font: {
                family: 'Inter, sans-serif',
                size: 15,
                weight: 600,
              },
            },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: '#6B7280' },
            ticks: {
              precision: 0,
              color: '#6B7280',
              padding: 8,
            },
          },
        },
      },
    });

    this.updateChart();
  }

  ngOnChanges(): void {
    this.updateChart();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  private updateChart(): void {
    if (!this.chart) return;

    this.chart.data.labels = this.skills.map(skill => skill.name);
    this.chart.data.datasets[0].data = this.skills.map(
      skill => skill.count,
    );

    this.chart.update();
  }
}
