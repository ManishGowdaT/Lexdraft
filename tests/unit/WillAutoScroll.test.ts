import { describe, expect, it } from 'vitest';
import { DEFAULT_WILL_STATE } from '../../src/types/willWizardTypes';
import { compileWill } from '../../src/utils/WillCompiler';

describe('Will preview auto-scroll', () => {
  it('renders the selected execution date in long ordinal form at every preview occurrence', () => {
    const html = compileWill({ ...DEFAULT_WILL_STATE, execution: { ...DEFAULT_WILL_STATE.execution, date: '2026-09-25' } });
    expect(html.match(/25th day of September, 2026/g)).toHaveLength(1);
    expect(html.match(/data-field="execution\.date"/g)).toHaveLength(1);
    expect(html).not.toContain('( 25th day of September, 2026)');
    expect(compileWill({ ...DEFAULT_WILL_STATE, execution: { ...DEFAULT_WILL_STATE.execution, date: '2026-02-30' } })).not.toContain('Invalid Date');
  });

  it('targets stable fields, reports manual scroll position, and restores without animation', () => {
    const preview = compileWill(DEFAULT_WILL_STATE, { interactive: true });
    const exported = compileWill(DEFAULT_WILL_STATE);

    expect(preview).toContain("data.type==='lexdraft-scroll-to'");
    expect(preview).toContain("item.getAttribute('data-field')===key");
    expect(preview).toContain("type:'lexdraft-preview-scroll-position'");
    expect(preview).toContain("data.type==='lexdraft-restore-scroll'");
    expect(preview).toContain("behavior:data.smooth===false?'auto':'smooth'");
    expect(preview).toContain('data-field="execution.date"');
    expect(exported).not.toContain('lexdraft-scroll-to');
  });
});
