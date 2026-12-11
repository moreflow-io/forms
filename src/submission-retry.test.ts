import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage, submitWithRetry } from './index';

afterEach(() => {
  vi.useRealTimers();
});

describe('submitWithRetry retry timing', () => {
  it('waits the HTTP-date Retry-After of a 503', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.parse('2026-12-07T10:00:00Z'));
    const waits: number[] = [];
    let calls = 0;
    await submitWithRetry({
      formId: 'form-retry-date',
      input: { data: {} },
      baseUrl: '',
      acquisitionTracking: false,
      storage: createMemoryStorage(),
      fetchImpl: async () => {
        calls += 1;
        return calls === 1
          ? new Response('busy', { status: 503, headers: { 'Retry-After': 'Mon, 07 Dec 2026 10:00:04 GMT' } })
          : Response.json({ id: 'ok' });
      },
      sleep: async (milliseconds) => {
        waits.push(milliseconds);
      }
    });
    expect(waits).toEqual([4000]);
  });

  it('aborts at once while it waits for a retry', async () => {
    const controller = new AbortController();
    let calls = 0;
    const started = Date.now();
    const submission = submitWithRetry({
      formId: 'form-retry-abort',
      input: { data: {} },
      baseUrl: '',
      acquisitionTracking: false,
      storage: createMemoryStorage(),
      signal: controller.signal,
      fetchImpl: async () => {
        calls += 1;
        setTimeout(() => controller.abort(), 10);
        return new Response('busy', { status: 503, headers: { 'Retry-After': '30' } });
      }
    });
    await expect(submission).rejects.toMatchObject({ code: 'ABORTED', retryable: false });
    expect(calls).toBe(1);
    expect(Date.now() - started).toBeLessThan(5000);
  });
});
