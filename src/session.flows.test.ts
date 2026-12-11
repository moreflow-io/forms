// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage, normalizePublicFormDefinition, type PublicFormDefinition } from './index';
import { createFormSession, type FormSessionOptions, toFormSessionError } from './session';
import type { TurnstileMountOptions } from './turnstile';

const turnstile = vi.hoisted(() => ({ mount: vi.fn() }));
vi.mock('./turnstile', () => ({ mountTurnstile: turnstile.mount }));

afterEach(() => {
  turnstile.mount.mockReset();
});

function definitionWith(
  overrides: Record<string, unknown> = {},
  contact: unknown[] = [{ id: 'phone', type: 'phone_number', required: true, verifyPhone: true }],
  settings: Record<string, unknown> = {}
) {
  return normalizePublicFormDefinition({
    id: 'form-1',
    accountId: 'account-1',
    honeypotField: 'website',
    spamProtection: { turnstile: { siteKey: '', mode: 'off' } },
    companyName: 'MPU West',
    language: 'de',
    version: {
      id: 'version-1',
      formId: 'form-1',
      settings: { submitButtonText: 'forms.settings.submitButton', thankYouPageUrl: '', ...settings },
      pages: [
        { id: 'step-topic', type: 'regular', components: [{ id: 'topic', type: 'dropdown', required: true, options: ['MPU'] }] },
        { id: 'step-contact', type: 'regular', components: contact }
      ],
      fieldMatching: []
    },
    ...overrides
  });
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function api(routes: Record<string, () => Response | Promise<Response>>) {
  const calls: string[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${String(input)}`;
    calls.push(key);
    const route = Object.keys(routes).find((candidate) => key.endsWith(candidate));
    if (!route) throw new Error(`Unexpected request ${key}`);
    const handler = routes[route];
    if (!handler) throw new Error(`Unexpected request ${key}`);
    return handler();
  });
  return { calls, fetchImpl };
}

function session(definition: PublicFormDefinition, options: FormSessionOptions = {}) {
  return createFormSession(definition, { baseUrl: '', storage: createMemoryStorage(), ...options });
}

const sendOk = () => json({ challengeId: 'challenge-1' });
const verifyOk = () => json({ verified: true });

describe('form session phone verification', () => {
  it('flags an empty or invalid number on sendCode without calling the API', async () => {
    const { calls, fetchImpl } = api({});
    const form = session(definitionWith(), { fetchImpl });

    expect(await form.phoneVerification.sendCode()).toBe(false);
    expect(form.getSnapshot()).toMatchObject({ stepIndex: 1, focusComponentId: 'phone', issues: { phone: { code: 'REQUIRED' } } });

    form.setValue('phone', '12');
    expect(await form.phoneVerification.sendCode()).toBe(false);
    expect(form.getSnapshot().issues.phone?.code).toBe('INVALID_PHONE_NUMBER');
    expect(calls).toEqual([]);
  });

  it('does nothing without a verification component or challenge', async () => {
    const form = session(definitionWith({}, [{ id: 'email', type: 'email' }]));

    expect(form.getSnapshot().phoneVerification).toBeNull();
    expect(await form.phoneVerification.sendCode()).toBe(false);
    expect(await form.phoneVerification.verify('123456')).toBe(false);
    form.phoneVerification.changeNumber();
    form.phoneVerification.setCode('1');
    expect(form.getSnapshot().phoneVerification).toBeNull();
  });

  it('verifies outside a submit without submitting, and resets when the verified number changes', async () => {
    const { calls, fetchImpl } = api({
      'PUT /forms/form-1/phone-verification': sendOk,
      'POST /forms/form-1/phone-verification': verifyOk
    });
    const form = session(definitionWith(), { fetchImpl });
    form.setValue('phone', '0170 1234567');

    expect(await form.phoneVerification.sendCode()).toBe(true);
    expect(form.getSnapshot().phoneVerification).toMatchObject({ status: 'code_sent', phoneNumber: '+491701234567' });
    expect(await form.phoneVerification.verify('123456')).toBe(true);
    expect(form.getSnapshot()).toMatchObject({ status: 'editing', phoneVerification: { status: 'verified' } });
    expect(calls).toHaveLength(2);

    form.setValue('phone', '+49 170 1234567');
    expect(form.getSnapshot().phoneVerification?.status).toBe('verified');

    form.setValue('phone', '0170 7654321');
    expect(form.getSnapshot().phoneVerification).toMatchObject({ status: 'idle', phoneNumber: undefined });
  });

  it('submits the verified number with its proof and asks for a new code when the server refuses it (moreflow-gvhnu8)', async () => {
    const bodies: unknown[] = [];
    let refuse = true;
    const routes: Record<string, () => Response> = {
      'PUT /forms/form-1/phone-verification': sendOk,
      'POST /forms/form-1/phone-verification': verifyOk,
      'POST /forms/form-1/submissions': () =>
        refuse
          ? json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'used', context: { phoneVerification: 'replayed' } } }, 400)
          : json({ success: true, data: { id: 'entry-1' } })
    };
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const key = `${init?.method ?? 'GET'} ${String(input)}`;
      const route = Object.keys(routes).find((candidate) => key.endsWith(candidate));
      if (!route) throw new Error(`Unexpected request ${key}`);
      if (route.endsWith('submissions')) bodies.push(JSON.parse(String(init?.body)));
      return routes[route]!();
    });
    const form = session(definitionWith({}, [{ id: 'phone', type: 'phone_number', required: true, verifyPhone: true }]), { fetchImpl, maxAttempts: 1 });
    form.setValue('topic', 'MPU');
    form.setValue('phone', '0170 1234567');
    await form.next();
    expect(await form.submit()).toBe(false);
    expect(form.getSnapshot().status).toBe('verifying');
    expect(await form.phoneVerification.verify('123456')).toBe(false);
    expect(bodies[0]).toMatchObject({ data: { phone: '+491701234567' }, phoneVerification: { challengeId: 'challenge-1' } });
    expect(form.getSnapshot()).toMatchObject({ status: 'editing', phoneVerification: { status: 'idle' } });

    refuse = false;
    expect(await form.submit()).toBe(false);
    expect(form.getSnapshot().status).toBe('verifying');
    expect(await form.phoneVerification.verify('123456')).toBe(true);
    expect(bodies[1]).toMatchObject({ phoneVerification: { challengeId: 'challenge-1' } });
  });

  it('keeps the code panel open when a resend fails', async () => {
    let sends = 0;
    const { fetchImpl } = api({
      'PUT /forms/form-1/phone-verification': () => {
        sends += 1;
        return sends === 1 ? sendOk() : json({ error: { code: 'RATE_LIMIT', message: 'Slow down.' } }, 429);
      }
    });
    const form = session(definitionWith(), { fetchImpl, language: 'en' });
    form.setValue('phone', '0170 1234567');

    expect(await form.phoneVerification.sendCode()).toBe(true);
    expect(await form.phoneVerification.resend()).toBe(false);
    expect(form.getSnapshot().phoneVerification).toMatchObject({ status: 'code_sent', error: { code: 'RATE_LIMIT' } });
  });

  it('goes back from verifying to editing the number', async () => {
    const { fetchImpl } = api({ 'PUT /forms/form-1/phone-verification': sendOk });
    const form = session(definitionWith(), { fetchImpl });
    form.setValue('topic', 'MPU');
    form.setValue('phone', '0170 1234567');

    expect(await form.submit()).toBe(false);
    expect(form.getSnapshot().status).toBe('verifying');
    expect(await form.next()).toBe(false);
    expect(await form.submit()).toBe(false);

    expect(form.back()).toBe(true);
    expect(form.getSnapshot()).toMatchObject({ status: 'editing', stepIndex: 1, phoneVerification: { status: 'idle', code: '' } });
    // The challenge is gone after changing the number.
    expect(await form.phoneVerification.verify('123456')).toBe(false);
  });

  it('verifies the first filled verified phone field when a legacy form has two', async () => {
    const { calls, fetchImpl } = api({
      'PUT /forms/form-1/phone-verification': () =>
        json({ challengeId: 'ch-second', phoneNumber: '+491701234567', expiresAt: '2026-04-17T10:10:00.000Z' }),
      'POST /forms/form-1/phone-verification': () =>
        json({ verified: true, phoneNumber: '+491701234567' }),
      'POST /forms/form-1/submissions': () => json({ id: 'submission-1' })
    });
    const form = session(
      definitionWith({}, [
        { id: 'phone_primary', type: 'phone_number', required: false, verifyPhone: true },
        { id: 'phone_secondary', type: 'phone_number', required: false, verifyPhone: true }
      ]),
      { fetchImpl, maxAttempts: 1 }
    );
    form.setValue('topic', 'MPU');
    form.setValue('phone_secondary', '+49 170 1234567');

    expect(form.getSnapshot().phoneVerification?.componentId).toBe('phone_secondary');
    expect(await form.submit()).toBe(false);
    expect(form.getSnapshot()).toMatchObject({
      status: 'verifying',
      phoneVerification: { componentId: 'phone_secondary', status: 'code_sent', phoneNumber: '+491701234567' }
    });

    expect(await form.phoneVerification.verify('123456')).toBe(true);
    expect(form.getSnapshot().status).toBe('submitted');
    expect(calls).toEqual([
      'PUT /forms/form-1/phone-verification',
      'POST /forms/form-1/phone-verification',
      'POST /forms/form-1/submissions'
    ]);
    expect(JSON.parse(String(fetchImpl.mock.calls[2]?.[1]?.body))).toMatchObject({
      data: { topic: 'MPU', phone_secondary: '+491701234567' },
      phoneVerification: { challengeId: 'ch-second' }
    });
  });

});

describe('form session submission edges', () => {
  const contact = [{ id: 'email', type: 'email', required: true }];

  it('drops a non-http thank-you redirect', async () => {
    const { fetchImpl } = api({ 'POST /forms/form-1/submissions': () => json({ id: 'submission-1' }) });
    const form = session(definitionWith({}, contact, { thankYouPageUrl: 'javascript:alert(1)' }), { fetchImpl });
    form.setValue('topic', 'MPU');
    form.setValue('email', 'erika@example.test');

    expect(await form.submit()).toBe(true);
    expect(form.getSnapshot().result?.redirectUrl).toBeUndefined();
  });

  it('drops a malformed thank-you redirect', async () => {
    const { fetchImpl } = api({ 'POST /forms/form-1/submissions': () => json({ id: 'submission-1' }) });
    const form = session(definitionWith({}, contact, { thankYouPageUrl: 'http://[broken' }), { fetchImpl });
    form.setValue('topic', 'MPU');
    form.setValue('email', 'erika@example.test');

    expect(await form.submit()).toBe(true);
    expect(form.getSnapshot()).toMatchObject({ status: 'submitted', progress: 1, result: { redirectUrl: undefined } });
  });

  it('ignores server-named fields the form does not have', async () => {
    const { fetchImpl } = api({
      'POST /forms/form-1/submissions': () =>
        json({ error: { code: 'VALIDATION_ERROR', message: 'Missing.', details: { missingFieldIds: ['ghost'] } } }, 400)
    });
    const form = session(definitionWith({}, contact), { fetchImpl });
    form.setValue('topic', 'MPU');
    form.setValue('email', 'erika@example.test');

    expect(await form.submit()).toBe(false);
    expect(form.getSnapshot()).toMatchObject({ status: 'editing', issues: {}, error: { code: 'VALIDATION_ERROR' } });
  });

  it('describes unknown failures as retryable-false REQUEST_FAILED', () => {
    expect(toFormSessionError('boom', { language: 'en' })).toMatchObject({ code: 'REQUEST_FAILED', retryable: false, cause: 'boom' });
    expect(toFormSessionError({ code: 'X', retryable: true }, { language: 'en' })).toMatchObject({ code: 'X', retryable: true });
  });
});

describe('form session Turnstile', () => {
  const enabled = { spamProtection: { turnstile: { siteKey: 'site-key', mode: 'require' } } };
  const contact = [{ id: 'email', type: 'email' }];

  it('is a no-op while Turnstile is off', async () => {
    const form = session(definitionWith({}, contact));
    const unmount = await form.turnstile.mount(document.createElement('div'));
    form.turnstile.setToken('token');
    form.turnstile.fail();

    unmount();
    expect(turnstile.mount).not.toHaveBeenCalled();
    expect(form.getSnapshot().turnstile).toMatchObject({ enabled: false, status: 'disabled', token: null });
  });

  it('tracks token, expiry and error callbacks and destroys the widget on unmount', async () => {
    const widget = { reset: vi.fn(), destroy: vi.fn() };
    let callbacks: TurnstileMountOptions | undefined;
    turnstile.mount.mockImplementation(async (_container: HTMLElement, mountOptions: TurnstileMountOptions) => {
      callbacks = mountOptions;
      return widget;
    });
    const form = session(definitionWith(enabled, contact));
    const container = document.createElement('div');

    const unmount = await form.turnstile.mount(container);

    expect(turnstile.mount).toHaveBeenCalledWith(container, expect.objectContaining({ siteKey: 'site-key' }));
    callbacks?.onToken?.('token-1');
    expect(form.getSnapshot().turnstile).toMatchObject({ token: 'token-1', status: 'ready' });
    callbacks?.onExpired?.();
    expect(form.getSnapshot().turnstile).toMatchObject({ token: null, status: 'loading' });
    callbacks?.onError?.();
    expect(form.getSnapshot().turnstile).toMatchObject({ token: null, status: 'error' });

    form.turnstile.setToken(null);
    expect(form.getSnapshot().turnstile.status).toBe('loading');
    form.turnstile.fail();
    expect(form.getSnapshot().turnstile.status).toBe('error');

    form.reset();
    expect(widget.reset).toHaveBeenCalledOnce();
    unmount();
    expect(widget.destroy).toHaveBeenCalledOnce();
    form.dispose();
    expect(widget.destroy).toHaveBeenCalledOnce();
  });

  it('reports a failed mount as a Turnstile and form error', async () => {
    turnstile.mount.mockRejectedValue({ code: 'TURNSTILE_UNAVAILABLE', retryable: true });
    const form = session(definitionWith(enabled, contact), { language: 'en' });

    const unmount = await form.turnstile.mount(document.createElement('div'));

    expect(unmount()).toBeUndefined();
    expect(form.getSnapshot()).toMatchObject({
      turnstile: { status: 'error' },
      error: { code: 'TURNSTILE_UNAVAILABLE', retryable: true }
    });
  });
});

describe('form session spam challenge', () => {
  const challengeMode = { spamProtection: { turnstile: { siteKey: '', mode: 'challenge' } } };
  const contact = [{ id: 'email', type: 'email' }];
  const challengeRequired = () =>
    json({ error: { code: 'ANTI_SPAM_CHALLENGE_REQUIRED', message: 'Solve the check.', details: { siteKey: 'challenge-key' } } }, 400);

  function submissionApi(responses: Array<() => Response>) {
    const bodies: Array<Record<string, unknown>> = [];
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      const next = responses.shift();
      if (!next) throw new Error('Unexpected submission');
      return next();
    });
    return { bodies, fetchImpl };
  }

  async function filledForm(fetchImpl: typeof fetch) {
    const form = session(definitionWith(challengeMode, contact), { fetchImpl });
    form.setValue('topic', 'MPU');
    form.setValue('email', 'ada@example.test');
    form.setHoneypot('https://autofill.example');
    return form;
  }

  it('shows no widget up front and declares challenge support on every submit', async () => {
    const { bodies, fetchImpl } = submissionApi([() => json({ id: 'entry-1' })]);
    const form = await filledForm(fetchImpl);
    expect(form.getSnapshot().turnstile).toMatchObject({ enabled: false, mode: 'challenge', challenge: false });

    expect(await form.submit()).toBe(true);
    expect(bodies[0]?.spam).toEqual({ honeypot: 'https://autofill.example', challengeSupported: true });
  });

  it('runs the challenge in the page container and resubmits with the token', async () => {
    let callbacks: TurnstileMountOptions | undefined;
    turnstile.mount.mockImplementation(async (_container: HTMLElement, mountOptions: TurnstileMountOptions) => {
      callbacks = mountOptions;
      return { reset: vi.fn(), destroy: vi.fn() };
    });
    const { bodies, fetchImpl } = submissionApi([challengeRequired, () => json({ id: 'entry-1' })]);
    const form = await filledForm(fetchImpl);

    const submitted = form.submit();
    await vi.waitFor(() => expect(form.getSnapshot().turnstile.challenge).toBe(true));
    expect(form.getSnapshot()).toMatchObject({
      status: 'submitting',
      turnstile: { enabled: true, siteKey: 'challenge-key', token: null, status: 'loading', challenge: true }
    });

    const container = document.createElement('div');
    await form.turnstile.mount(container);
    expect(turnstile.mount).toHaveBeenCalledWith(container, expect.objectContaining({ siteKey: 'challenge-key' }));
    callbacks?.onToken?.('human-token');

    expect(await submitted).toBe(true);
    expect(bodies[1]?.spam).toEqual({
      honeypot: 'https://autofill.example',
      turnstileToken: 'human-token',
      challengeSupported: true
    });
    expect(form.getSnapshot()).toMatchObject({ status: 'submitted', turnstile: { enabled: false, challenge: false } });
  });

  it('shows its own overlay when the page mounts no container', async () => {
    vi.useFakeTimers();
    try {
      let callbacks: TurnstileMountOptions | undefined;
      let mountedInto: HTMLElement | undefined;
      turnstile.mount.mockImplementation(async (container: HTMLElement, mountOptions: TurnstileMountOptions) => {
        mountedInto = container;
        callbacks = mountOptions;
        return { reset: vi.fn(), destroy: vi.fn() };
      });
      const { fetchImpl } = submissionApi([challengeRequired, () => json({ id: 'entry-1' })]);
      const form = await filledForm(fetchImpl);

      const submitted = form.submit();
      await vi.waitFor(() => expect(form.getSnapshot().turnstile.challenge).toBe(true));
      expect(document.querySelector('[data-moreflow-turnstile-challenge]')).toBeNull();
      await vi.advanceTimersByTimeAsync(1500);

      const overlay = document.querySelector('[data-moreflow-turnstile-challenge]');
      expect(overlay?.getAttribute('role')).toBe('dialog');
      expect(overlay?.contains(mountedInto ?? null)).toBe(true);
      callbacks?.onToken?.('human-token');

      expect(await submitted).toBe(true);
      expect(document.querySelector('[data-moreflow-turnstile-challenge]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('resubmits without challenge support when the widget fails, so the lead is kept for review', async () => {
    let callbacks: TurnstileMountOptions | undefined;
    turnstile.mount.mockImplementation(async (_container: HTMLElement, mountOptions: TurnstileMountOptions) => {
      callbacks = mountOptions;
      return { reset: vi.fn(), destroy: vi.fn() };
    });
    const { bodies, fetchImpl } = submissionApi([challengeRequired, () => json({ id: 'entry-1', status: 'spam' })]);
    const form = await filledForm(fetchImpl);

    const submitted = form.submit();
    await vi.waitFor(() => expect(form.getSnapshot().turnstile.challenge).toBe(true));
    await form.turnstile.mount(document.createElement('div'));
    callbacks?.onError?.();

    expect(await submitted).toBe(true);
    expect(bodies[1]?.spam).toEqual({ honeypot: 'https://autofill.example' });
    expect(form.getSnapshot()).toMatchObject({ status: 'submitted', turnstile: { challenge: false } });
  });

  it('asks for a fresh check when Turnstile rejects the challenge token', async () => {
    const widget = { reset: vi.fn(), destroy: vi.fn() };
    let callbacks: TurnstileMountOptions | undefined;
    turnstile.mount.mockImplementation(async (_container: HTMLElement, mountOptions: TurnstileMountOptions) => {
      callbacks = mountOptions;
      return widget;
    });
    const invalid = () => json({ error: { code: 'ANTI_SPAM_INVALID', message: 'Rejected.' } }, 400);
    const { bodies, fetchImpl } = submissionApi([challengeRequired, invalid, () => json({ id: 'entry-1' })]);
    const form = await filledForm(fetchImpl);

    const submitted = form.submit();
    await vi.waitFor(() => expect(form.getSnapshot().turnstile.challenge).toBe(true));
    await form.turnstile.mount(document.createElement('div'));
    callbacks?.onToken?.('stale-token');
    await vi.waitFor(() => expect(widget.reset).toHaveBeenCalledOnce());
    expect(form.getSnapshot()).toMatchObject({ status: 'submitting', turnstile: { challenge: true, token: null } });

    callbacks?.onToken?.('fresh-token');
    expect(await submitted).toBe(true);
    expect(bodies[2]?.spam).toMatchObject({ turnstileToken: 'fresh-token' });
  });

  it('settles a pending challenge as not submitted on reset', async () => {
    turnstile.mount.mockResolvedValue({ reset: vi.fn(), destroy: vi.fn() });
    const { fetchImpl } = submissionApi([challengeRequired]);
    const form = await filledForm(fetchImpl);

    const submitted = form.submit();
    await vi.waitFor(() => expect(form.getSnapshot().turnstile.challenge).toBe(true));
    form.reset();

    expect(await submitted).toBe(false);
    expect(form.getSnapshot()).toMatchObject({ status: 'editing', turnstile: { enabled: false, challenge: false } });
  });
});
