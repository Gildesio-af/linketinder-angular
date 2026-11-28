import {
  AfterViewInit,
  Component,
  ElementRef,
  input,
  computed,
  effect,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import Chart from 'chart.js/auto';
import type { SkillCount } from '../../models/skill-count';

@Component({
  selector: 'app-skills-chart',
  templateUrl: './skills-chart.html',
  styleUrl: './skills-chart.css',
})
export class SkillsChart
  implements AfterViewInit, OnDestroy
{
  readonly skills = input.required<readonly SkillCount[]>();
  readonly chartHeight = computed(() => Math.max(280, this.skills().length * 48 + 40));

  constructor() {
    effect(() => {
      this.skills();
      this.updateChart();
    });
  }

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
            borderSkipped: 'start',
            barThickness: 24,
          },
        ],
      },
      options: {
        indexAxis: 'y',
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
            beginAtZero: true,
            grid: { color: '#E5E7EB' },
            border: { display: false },
            ticks: {
              precision: 0,
              color: '#4B5563',
              font: {
                family: 'Inter, sans-serif',
                size: 12,
                weight: 600,
              },
            },
          },
          y: {
            border: { display: false },
            grid: { display: false },
            ticks: {
              autoSkip: false,
              color: '#4B5563',
              padding: 12,
              font: {
                family: 'Inter, sans-serif',
                size: 12,
                weight: 600,
              },
            },
          },
        },
      },
    });

    this.updateChart();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  private updateChart(): void {
    if (!this.chart) return;

    this.chart.data.labels = this.skills().map(skill => skill.name);
    this.chart.data.datasets[0].data = this.skills().map(
      skill => skill.count,
    );

    this.chart.update();
  }
}
