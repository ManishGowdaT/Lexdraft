import React from 'react';
import { useApp } from '../../context/AppContext';
import { templateIsAllowed } from '../../../shared/templateCategories';

/** Gate every direct wizard entry; retain an open unsaved form if access changes. */
export function TemplateAccessBoundary({ templateId, children }: { templateId: string | null; children: React.ReactNode }) {
  const { currentUser, templates, setActiveTab } = useApp();
  const template = templates.find(item => item.id === templateId);
  const allowed = currentUser.role === 'boss' || currentUser.role === 'employee' && !!templateId
    && templateIsAllowed(currentUser, template ?? { id: templateId });
  const [opened, setOpened] = React.useState(false);
  React.useEffect(() => { if (allowed) setOpened(true); }, [allowed]);
  return <>{!allowed && <section role="status" className="m-6 rounded-xl border border-slate-200 bg-white p-6 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"><h2 className="font-semibold">Agreement access is restricted</h2><p className="mt-2 text-sm text-slate-500">Ask your Partner to enable this category in Settings & Team. If access just changed, any open draft remains in this tab while you wait for access to be restored.</p><button type="button" onClick={() => { if (!opened || window.confirm('Leave this agreement? Unsaved changes in this form will be lost.')) setActiveTab('document_generator'); }} className="mt-4 min-h-11 rounded-lg border px-3 text-sm">Back to Document Generator</button></section>}{(allowed || opened) && <div style={{ display: allowed ? 'contents' : 'none' }} inert={!allowed}>{children}</div>}</>;
}
