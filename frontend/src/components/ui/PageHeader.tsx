import React from 'react';
import { cn } from '../../utils/cn';

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
    <div>
      <h1 className="text-xl font-semibold text-zinc-950 tracking-[-0.02em]">{title}</h1>
      {subtitle && <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ReactNode;
  tone?: 'navy' | 'emerald' | 'blue' | 'amber' | 'rose' | 'purple';
  onClick?: () => void;
}> = ({ label, value, sublabel, icon, onClick }) => (
  <div
    onClick={onClick}
    className={cn(
      'bg-white rounded-xl border border-zinc-200 p-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all flex flex-col justify-between gap-2.5',
      onClick && 'cursor-pointer hover:border-zinc-400'
    )}
  >
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium text-zinc-500 truncate">{label}</span>
      <span className="text-zinc-400 shrink-0">{icon}</span>
    </div>
    <div>
      <div className="text-2xl font-semibold text-zinc-950 tracking-[-0.02em] tabular-nums truncate">
        {value}
      </div>
      {sublabel && <p className="text-[11px] text-zinc-400 mt-0.5 truncate">{sublabel}</p>}
    </div>
  </div>
);
