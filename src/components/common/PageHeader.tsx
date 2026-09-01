import React from 'react';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  subtitle,
  actions,
  className = '',
}) => {
  return (
    <div className={`flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#e5e5e5] dark:border-slate-800 ${className}`}>
      <div className="space-y-1 min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-[#a3a3a3] dark:text-slate-500">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl md:text-[26px] font-semibold text-[#171717] dark:text-slate-100 tracking-tight leading-snug truncate">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-[#737373] dark:text-slate-400 font-normal leading-normal">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex items-center gap-3 shrink-0">{actions}</div>}
    </div>
  );
};
