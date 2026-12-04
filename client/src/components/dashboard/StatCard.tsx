import type { ReactNode } from 'react';

interface StatCardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  icon: ReactNode;
  tone?: 'navy' | 'teal' | 'green' | 'amber' | 'red';
}

const TONE_MAP = {
  navy: 'bg-slate-100 text-[#0F2942]',
  teal: 'bg-teal-50 text-teal-700',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-rose-50 text-rose-700',
};

export function StatCard({ title, value, subtitle, icon, tone = 'navy' }: StatCardProps) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{title}</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
            {value}
          </p>
          {subtitle && <p className="mt-1 truncate text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${TONE_MAP[tone]}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}
