import { afterEach, describe, expect, it, vi } from 'vitest';

class MockBroadcastChannel {
  static channels: MockBroadcastChannel[] = [];
  private listeners = new Set<(event: MessageEvent) => void>();
  closed = false;

  constructor(_name: string) {
    MockBroadcastChannel.channels.push(this);
  }

  addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
    if (type === 'message' && typeof listener === 'function') {
      this.listeners.add(listener as (event: MessageEvent) => void);
    }
  }

  postMessage(data: unknown) {
    for (const channel of MockBroadcastChannel.channels) {
      if (channel === this || channel.closed) continue;
      for (const listener of channel.listeners) listener(new MessageEvent('message', { data }));
    }
  }

  static deliverFromAnotherTab(data: unknown) {
    for (const channel of MockBroadcastChannel.channels) {
      if (channel.closed) continue;
      for (const listener of channel.listeners) listener(new MessageEvent('message', { data }));
    }
  }

  close() {
    this.closed = true;
  }
}

describe('workspace-scoped cross-tab auth invalidation', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    MockBroadcastChannel.channels = [];
  });

  it('does not invalidate a Client tab when a staff session changes', async () => {
    vi.resetModules();
    const fakeWindow = Object.assign(new EventTarget(), { BroadcastChannel: MockBroadcastChannel });
    vi.stubGlobal('window', fakeWindow);
    const { broadcastAuthSessionInvalidation, getAccessToken, getAuthEpoch, setAccessToken, setAuthSessionBoundary } = await import('../../src/services/api');
    setAuthSessionBoundary('client');
    setAccessToken('client-access-token');
    const epoch = getAuthEpoch();

    broadcastAuthSessionInvalidation('staff');

    expect(getAccessToken()).toBe('client-access-token');
    expect(getAuthEpoch()).toBe(epoch);
  });

  it('invalidates a tab only when its own workspace boundary changes', async () => {
    vi.resetModules();
    const fakeWindow = Object.assign(new EventTarget(), { BroadcastChannel: MockBroadcastChannel });
    vi.stubGlobal('window', fakeWindow);
    const { broadcastAuthSessionInvalidation, getAccessToken, getAuthEpoch, setAccessToken, setAuthSessionBoundary } = await import('../../src/services/api');
    setAuthSessionBoundary('staff');
    setAccessToken('staff-access-token');
    const epoch = getAuthEpoch();
    let invalidatedBoundary: unknown;
    fakeWindow.addEventListener('lexdraft:session-invalidated', event => {
      invalidatedBoundary = (event as CustomEvent<{ boundary: unknown }>).detail.boundary;
    });

    broadcastAuthSessionInvalidation('client');
    expect(getAccessToken()).toBe('staff-access-token');
    expect(getAuthEpoch()).toBe(epoch);

    MockBroadcastChannel.deliverFromAnotherTab({ type: 'invalidate', boundary: 'staff', sourceId: 'another-tab' });
    expect(getAccessToken()).toBeNull();
    expect(getAuthEpoch()).toBe(epoch + 1);
    expect(invalidatedBoundary).toBe('staff');
  });

  it('applies the same boundary check with the localStorage fallback', async () => {
    vi.resetModules();
    const fakeWindow = new EventTarget();
    const stored: string[] = [];
    vi.stubGlobal('window', fakeWindow);
    vi.stubGlobal('localStorage', {
      setItem: (_key: string, value: string) => { stored.push(value); },
    });
    const { broadcastAuthSessionInvalidation, getAccessToken, getAuthEpoch, setAccessToken, setAuthSessionBoundary } = await import('../../src/services/api');
    setAuthSessionBoundary('client');
    setAccessToken('client-access-token');
    const epoch = getAuthEpoch();

    broadcastAuthSessionInvalidation('staff');
    const staffMessage = stored.at(-1)!;
    fakeWindow.dispatchEvent(Object.assign(new Event('storage'), { key: 'lexdraft-auth-invalidation', newValue: staffMessage }));
    expect(getAccessToken()).toBe('client-access-token');
    expect(getAuthEpoch()).toBe(epoch);

    const clientMessage = JSON.stringify({ type: 'invalidate', boundary: 'client', sourceId: 'another-tab' });
    fakeWindow.dispatchEvent(Object.assign(new Event('storage'), { key: 'lexdraft-auth-invalidation', newValue: clientMessage }));
    expect(getAccessToken()).toBeNull();
    expect(getAuthEpoch()).toBe(epoch + 1);
  });

  it('does not process its own same-boundary broadcast as a remote logout', async () => {
    vi.resetModules();
    const fakeWindow = Object.assign(new EventTarget(), { BroadcastChannel: MockBroadcastChannel });
    vi.stubGlobal('window', fakeWindow);
    const { broadcastAuthSessionInvalidation, getAccessToken, getAuthEpoch, setAccessToken, setAuthSessionBoundary } = await import('../../src/services/api');
    setAuthSessionBoundary('staff');
    setAccessToken('staff-access-token');
    const epoch = getAuthEpoch();

    broadcastAuthSessionInvalidation('staff');

    expect(getAccessToken()).toBe('staff-access-token');
    expect(getAuthEpoch()).toBe(epoch);
  });

  it('can broadcast safely when crypto.randomUUID is unavailable', async () => {
    vi.resetModules();
    const fakeWindow = Object.assign(new EventTarget(), { BroadcastChannel: MockBroadcastChannel });
    vi.stubGlobal('window', fakeWindow);
    vi.stubGlobal('crypto', {});
    const { broadcastAuthSessionInvalidation, getAccessToken, setAccessToken, setAuthSessionBoundary } = await import('../../src/services/api');
    setAuthSessionBoundary('client');
    setAccessToken('client-access-token');

    expect(() => broadcastAuthSessionInvalidation('client')).not.toThrow();
    expect(getAccessToken()).toBe('client-access-token');
  });
});
