import React from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.FC<{ className?: string }>;
  iconColor?: string;
  attentionNeeded?: boolean;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = 'text-[#737373] dark:text-slate-400',
  attentionNeeded = false,
  className = '',
}) => {
  return (
    <div
      className={`p-5 rounded-xl transition-all shadow-2xs ${
        attentionNeeded
          ? 'bg-rose-50/40 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50'
          : 'bg-white dark:bg-slate-900 border border-[#e5e5e5] dark:border-slate-800'
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-medium text-[#737373] dark:text-slate-400">
          {title}
        </span>
        {Icon && <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />}
      </div>
      <div className="text-2xl md:text-3xl font-semibold text-[#171717] dark:text-slate-100 tracking-tight leading-none mb-1">
        {value}
      </div>
      {subtitle && (
        <p className="text-xs text-[#737373] dark:text-slate-400 mt-1.5 font-normal">
          {subtitle}
        </p>
      )}
    </div>
  );
};
