import React from 'react';

export const ESignOption: React.FC<{
  id: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}> = ({ id, checked, disabled = false, onChange }) => (
  <div className="my-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-950">
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm font-semibold">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={event => onChange(event.target.checked)}
        className="mt-0.5 size-4 accent-violet-700"
      />
      <span>E-Sign Agreement Required</span>
    </label>
    <p className="mt-2 pl-7 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
      When selected, the approved document follows the existing electronic-signing setup in Workflow Kanban. The current Aadhaar option is a demo flow, not a live Aadhaar integration.
    </p>
  </div>
);

