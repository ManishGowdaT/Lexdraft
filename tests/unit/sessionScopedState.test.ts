import { describe, expect, it, vi } from 'vitest';
import { createSessionScopedSetter } from '../../src/utils/sessionScopedState';

describe('createSessionScopedSetter', () => {
  it('allows updates for the active session generation', () => {
    const generationRef = { current: 3 };
    const setter = vi.fn();
    const scopedSetter = createSessionScopedSetter(setter, 3, generationRef);

    scopedSetter(['current account data']);

    expect(setter).toHaveBeenCalledWith(['current account data']);
  });

  it('drops updates captured before logout or account switching', () => {
    const generationRef = { current: 3 };
    const setter = vi.fn();
    const scopedSetter = createSessionScopedSetter(setter, 3, generationRef);

    generationRef.current += 1;
    scopedSetter(['previous account data']);

    expect(setter).not.toHaveBeenCalled();
  });
});
