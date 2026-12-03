import React from 'react';
import { cn } from '../../utils/cn';

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
    <div>
      <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">{title}</h1>
      {subtitle && <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{subtitle}</p>}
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
}> = ({ label, value, sublabel, icon, tone = 'blue', onClick }) => {
  const tones = {
    navy: 'bg-[#0b1f3a]/10 text-[#0b1f3a]',
    emerald: 'bg-emerald-50 text-emerald-700',
    blue: 'bg-blue-50 text-blue-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    purple: 'bg-purple-50 text-purple-700',
  };

  return (
    <div
      onClick={onClick}
      className={cn(
        'bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs transition-all flex flex-col justify-between gap-3',
        onClick && 'cursor-pointer hover:border-blue-300 hover:shadow-sm'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">{label}</span>
        <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', tones[tone])}>
          {icon}
        </div>
      </div>
      <div>
        <div className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight tabular-nums truncate">
          {value}
        </div>
        {sublabel && <p className="text-[11px] text-slate-400 font-medium mt-0.5 truncate">{sublabel}</p>}
      </div>
    </div>
  );
};
