import React from 'react';

/** Dock within the form's horizontal bounds and reserve its real wrapped height. */
export function IntakeActionBar({ children }: { children: React.ReactNode }) {
  const anchor = React.useRef<HTMLDivElement>(null);
  const bar = React.useRef<HTMLElement>(null);
  const [bounds, setBounds] = React.useState<{ left: number; width: number; height: number }>();
  React.useLayoutEffect(() => {
    const update = () => {
      if (!anchor.current || !bar.current) return;
      const rect = anchor.current.getBoundingClientRect();
      const height = bar.current.getBoundingClientRect().height;
      setBounds(previous => previous?.left === rect.left && previous.width === rect.width && previous.height === height ? previous : { left: rect.left, width: rect.width, height });
    };
    update();
    const observer = new ResizeObserver(update);
    if (anchor.current) observer.observe(anchor.current);
    if (bar.current) observer.observe(bar.current);
    window.addEventListener('resize', update);
    return () => { observer.disconnect(); window.removeEventListener('resize', update); };
  }, []);
  return <div ref={anchor} style={{ minHeight: bounds?.height }}>
    <footer ref={bar} className="intake-action-bar z-40 flex flex-wrap items-center justify-between gap-3 rounded-t-lg border-t border-slate-200 bg-white py-3 dark:border-slate-700 dark:bg-slate-900"
      style={bounds ? { position: 'fixed', bottom: 0, left: bounds.left, width: bounds.width, paddingBottom: 'max(12px, env(safe-area-inset-bottom))' } : undefined}>
      {children}
    </footer>
  </div>;
}
