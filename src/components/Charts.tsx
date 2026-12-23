import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';
import { useEffect, useRef } from 'react';
import type { AnalyticsSummary, EnrichedJob } from '../../shared/types.ts';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler
);

const FONT_FAMILY = "'DM Sans', system-ui, sans-serif";
const BASE_TOOLTIP = {
  backgroundColor: '#0F172A',
  titleColor: '#F8FAFC',
  bodyColor: '#E2E8F0',
  padding: 10,
  cornerRadius: 8,
  titleFont: { family: FONT_FAMILY, size: 12, weight: 'bold' as const },
  bodyFont: { family: FONT_FAMILY, size: 11 },
  displayColors: true,
  boxWidth: 8,
  boxHeight: 8,
  usePointStyle: true,
};

export function DepartmentPlacementChart({ data }: { data: AnalyticsSummary['departmentStats'] }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const ctx = ref.current.getContext('2d');
    const placedGrad = ctx?.createLinearGradient(0, 0, 0, 260);
    placedGrad?.addColorStop(0, '#1D4ED8');
    placedGrad?.addColorStop(1, '#1E3A8A');

    const chart = new Chart(ref.current, {
      type: 'bar',
      data: {
        labels: data.map((d) => d.code),
        datasets: [
          {
            label: 'Total Students',
            data: data.map((d) => d.total_students),
            backgroundColor: '#CBD5E1',
            hoverBackgroundColor: '#94A3B8',
            borderRadius: 6,
            barPercentage: 0.72,
          },
          {
            label: 'Placed Students',
            data: data.map((d) => d.placed_students),
            backgroundColor: placedGrad || '#1E40AF',
            hoverBackgroundColor: '#1E3A8A',
            borderRadius: 6,
            barPercentage: 0.72,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 750, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          tooltip: BASE_TOOLTIP,
          legend: {
            position: 'top',
            align: 'end',
            labels: { font: { family: FONT_FAMILY, size: 11 }, boxWidth: 10, usePointStyle: true, pointStyle: 'rectRounded' },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { family: FONT_FAMILY, size: 11, weight: 'bold' }, color: '#334155' } },
          y: { beginAtZero: true, ticks: { precision: 0, font: { family: FONT_FAMILY, size: 11 }, color: '#64748B' }, grid: { color: '#F1F5F9' } },
        },
      },
    });
    return () => chart.destroy();
  }, [data]);
  return <div className="relative h-64 w-full"><canvas ref={ref} /></div>;
}

export function StatusDistributionChart({ data }: { data: AnalyticsSummary['statusDistribution'] }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, {
      type: 'doughnut',
      data: {
        labels: data.map((d) => d.status),
        datasets: [
          {
            data: data.map((d) => d.count),
            backgroundColor: ['#3B82F6', '#0EA5E9', '#D97706', '#1E40AF', '#059669', '#DC2626', '#94A3B8'],
            hoverOffset: 8,
            borderWidth: 2,
            borderColor: '#FFFFFF',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        animation: { animateRotate: true, duration: 800 },
        plugins: {
          tooltip: BASE_TOOLTIP,
          legend: {
            position: 'right',
            labels: { font: { family: FONT_FAMILY, size: 11 }, boxWidth: 10, padding: 11, usePointStyle: true },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [data]);
  return <div className="relative h-64 w-full"><canvas ref={ref} /></div>;
}

export function CompanyRecruitmentChart({ data }: { data: AnalyticsSummary['companyStats'] }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const top = [...data].sort((a, b) => b.total_applications - a.total_applications).slice(0, 8);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, {
      type: 'bar',
      data: {
        labels: top.map((c) => c.name.replace(/^Demo\s+/, '')),
        datasets: [
          {
            label: 'Applications',
            data: top.map((c) => c.total_applications),
            backgroundColor: '#CBD5E1',
            hoverBackgroundColor: '#94A3B8',
            borderRadius: 5,
          },
          {
            label: 'Selected',
            data: top.map((c) => c.selected_count),
            backgroundColor: '#059669',
            hoverBackgroundColor: '#047857',
            borderRadius: 5,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 750, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          tooltip: BASE_TOOLTIP,
          legend: { position: 'top', align: 'end', labels: { font: { family: FONT_FAMILY, size: 11 }, boxWidth: 10, usePointStyle: true } },
        },
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0, font: { family: FONT_FAMILY, size: 11 }, color: '#64748B' }, grid: { color: '#F1F5F9' } },
          y: { grid: { display: false }, ticks: { font: { family: FONT_FAMILY, size: 11 }, color: '#334155' } },
        },
      },
    });
    return () => chart.destroy();
  }, [data]);
  return <div className="relative h-64 w-full"><canvas ref={ref} /></div>;
}

export function MonthlyTrendChart({ data }: { data: AnalyticsSummary['monthlyTrends'] }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const ctx = ref.current.getContext('2d');
    const areaGrad = ctx?.createLinearGradient(0, 0, 0, 260);
    areaGrad?.addColorStop(0, 'rgba(29, 78, 216, 0.22)');
    areaGrad?.addColorStop(1, 'rgba(29, 78, 216, 0.01)');

    const chart = new Chart(ref.current, {
      type: 'line',
      data: {
        labels: data.map((m) => m.month),
        datasets: [
          {
            label: 'Applications',
            data: data.map((m) => m.applications),
            borderColor: '#1E40AF',
            backgroundColor: areaGrad || 'rgba(30, 64, 175, 0.08)',
            fill: true,
            tension: 0.35,
            borderWidth: 2.5,
            pointRadius: 3.5,
            pointHoverRadius: 6,
            pointBackgroundColor: '#1E40AF',
          },
          {
            label: 'Selected',
            data: data.map((m) => m.selected),
            borderColor: '#059669',
            backgroundColor: 'transparent',
            tension: 0.35,
            borderWidth: 2.2,
            pointRadius: 3.5,
            pointHoverRadius: 6,
            pointBackgroundColor: '#059669',
          },
          {
            label: 'Offers Issued',
            data: data.map((m) => m.offers),
            borderColor: '#D97706',
            backgroundColor: 'transparent',
            tension: 0.35,
            borderWidth: 2,
            borderDash: [4, 4],
            pointRadius: 3,
            pointHoverRadius: 5,
            pointBackgroundColor: '#D97706',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 850, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          tooltip: BASE_TOOLTIP,
          legend: { position: 'top', align: 'end', labels: { font: { family: FONT_FAMILY, size: 11 }, boxWidth: 10, usePointStyle: true } },
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { family: FONT_FAMILY, size: 11 }, color: '#64748B' } },
          y: { beginAtZero: true, ticks: { precision: 0, font: { family: FONT_FAMILY, size: 11 }, color: '#64748B' }, grid: { color: '#F1F5F9' } },
        },
      },
    });
    return () => chart.destroy();
  }, [data]);
  return <div className="relative h-64 w-full"><canvas ref={ref} /></div>;
}

export function DepartmentCtcChart({ data }: { data: AnalyticsSummary['departmentStats'] }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, {
      type: 'bar',
      data: {
        labels: data.map((d) => d.code),
        datasets: [
          {
            label: 'Placement Rate (%)',
            data: data.map((d) => d.placement_pct),
            backgroundColor: '#059669',
            borderRadius: 6,
            yAxisID: 'y',
          },
          {
            label: 'Avg Job CTC (LPA)',
            data: data.map((d) => Number((d.avg_ctc / 100000).toFixed(2))),
            backgroundColor: '#1E40AF',
            borderRadius: 6,
            yAxisID: 'y1',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 750, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          tooltip: BASE_TOOLTIP,
          legend: { position: 'top', align: 'end', labels: { font: { family: FONT_FAMILY, size: 11 }, boxWidth: 10, usePointStyle: true } },
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { family: FONT_FAMILY, size: 11, weight: 'bold' }, color: '#334155' } },
          y: {
            beginAtZero: true,
            max: 100,
            title: { display: true, text: 'Placement %', font: { family: FONT_FAMILY, size: 10 }, color: '#64748B' },
            ticks: { font: { family: FONT_FAMILY, size: 11 }, color: '#64748B' },
            grid: { color: '#F1F5F9' },
          },
          y1: {
            beginAtZero: true,
            position: 'right',
            title: { display: true, text: 'CTC (LPA)', font: { family: FONT_FAMILY, size: 10 }, color: '#64748B' },
            ticks: { font: { family: FONT_FAMILY, size: 11 }, color: '#64748B' },
            grid: { drawOnChartArea: false },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [data]);
  return <div className="relative h-64 w-full"><canvas ref={ref} /></div>;
}

export function CompanyPostingsChart({ jobs }: { jobs: EnrichedJob[] }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const sorted = [...jobs].sort((a, b) => b.application_count - a.application_count).slice(0, 8);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, {
      type: 'bar',
      data: {
        labels: sorted.map((j) => (j.title.length > 22 ? `${j.title.slice(0, 20)}…` : j.title)),
        datasets: [
          {
            label: 'Applicants',
            data: sorted.map((j) => j.application_count),
            backgroundColor: sorted.map((j) => (j.status === 'Open' ? '#1E40AF' : '#94A3B8')),
            borderRadius: 6,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 700, easing: 'easeOutQuart' },
        plugins: {
          tooltip: BASE_TOOLTIP,
          legend: { display: false },
        },
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0, font: { family: FONT_FAMILY, size: 11 }, color: '#64748B' }, grid: { color: '#F1F5F9' } },
          y: { grid: { display: false }, ticks: { font: { family: FONT_FAMILY, size: 11 }, color: '#334155' } },
        },
      },
    });
    return () => chart.destroy();
  }, [jobs]);
  return <div className="relative h-60 w-full"><canvas ref={ref} /></div>;
}

export function StudentSkillsDemandChart({ jobs, mySkillNames }: { jobs: EnrichedJob[]; mySkillNames: Set<string> }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const counts = new Map<string, number>();
  for (const j of jobs) {
    for (const s of j.required_skill_names) {
      counts.set(s, (counts.get(s) ?? 0) + 1);
    }
  }
  const top = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  useEffect(() => {
    if (!ref.current || top.length === 0) return;
    const chart = new Chart(ref.current, {
      type: 'bar',
      data: {
        labels: top.map(([name]) => name),
        datasets: [
          {
            label: 'Openings Requiring Skill',
            data: top.map(([, cnt]) => cnt),
            backgroundColor: top.map(([name]) => (mySkillNames.has(name) ? '#059669' : '#CBD5E1')),
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 700, easing: 'easeOutQuart' },
        plugins: {
          tooltip: {
            ...BASE_TOOLTIP,
            callbacks: {
              afterLabel: (ctx) => (mySkillNames.has(String(ctx.label)) ? 'Status: You have this skill' : 'Status: Add to improve eligibility'),
            },
          },
          legend: { display: false },
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { family: FONT_FAMILY, size: 11 }, color: '#334155' } },
          y: { beginAtZero: true, ticks: { precision: 0, font: { family: FONT_FAMILY, size: 11 }, color: '#64748B' }, grid: { color: '#F1F5F9' } },
        },
      },
    });
    return () => chart.destroy();
  }, [jobs, mySkillNames]);

  if (top.length === 0) {
    return <div className="text-xs text-slate-500 py-8 text-center">Skill demand will appear as open postings are published.</div>;
  }
  return <div className="relative h-52 w-full"><canvas ref={ref} /></div>;
}
