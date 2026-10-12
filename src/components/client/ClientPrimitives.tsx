import React from 'react';

export function ClientButton({ variant = 'secondary', className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) {
  return <button type="button" {...props} className={`client-button client-button-${variant} ${className}`} />;
}
export function ClientCard({ className = '', ...props }: React.HTMLAttributes<HTMLElement>) {
  return <section {...props} className={`client-card ${className}`} />;
}
export function ClientStatusChip({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'success' | 'warning' | 'danger' }) {
  return <span className={`client-status-chip client-status-${tone}`}><span aria-hidden="true" className="client-status-dot" />{children}</span>;
}
export function ClientField({ label, helper, id, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; helper?: string; id: string }) {
  return <label className="client-field" htmlFor={id}><span>{label}</span><input {...props} id={id} aria-describedby={helper ? `${id}-help` : props['aria-describedby']} />{helper && <span id={`${id}-help`} className="client-field-helper">{helper}</span>}</label>;
}
export function ClientPageHeader({ title, subtitle, actions, eyebrow = 'Client workspace' }: { title: string; subtitle: string; actions?: React.ReactNode; eyebrow?: string }) {
  return <header className="client-premium-page-header"><div><p className="client-page-eyebrow">{eyebrow}</p><h1>{title}</h1><p>{subtitle}</p></div>{actions && <div className="client-page-actions">{actions}</div>}</header>;
}
export function ClientEmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className="client-empty-state"><h3>{title}</h3><p>{description}</p>{action}</div>;
}
