import { describe, expect, it, vi } from 'vitest';
import {
  createMemoryStorage,
  formInputComponents,
  HIDDEN_FIELD_COMPONENT_TYPE,
  hiddenFieldDefaults,
  isComponentVisibleToVisitors,
  normalizePublicFormDefinition,
  validateFormPage
} from './index';
import { createFormSession } from './session';

// Hidden fields carry values a calculator or scorecard computes: never shown, always submitted.
const definition = normalizePublicFormDefinition({
  id: 'form-1',
  accountId: 'account-1',
  honeypotField: 'website',
  spamProtection: { turnstile: { siteKey: '', mode: 'off' } },
  language: 'de',
  version: {
    id: 'version-1',
    formId: 'form-1',
    settings: {},
    pages: [
      {
        id: 'step-1',
        type: 'regular',
        components: [
          { id: 'email', type: 'email', required: true },
          { id: 'score', type: 'hidden', label: 'Score', required: true, defaultValue: '0' },
          { id: 'tier', type: 'hidden', label: 'Tier' }
        ]
      }
    ]
  }
});

describe('hidden fields', () => {
  it('keeps the default value on the normalized component', () => {
    const [step] = definition.pages;
    const score = step?.type === 'regular' ? step.components.find((component) => component.id === 'score') : undefined;
    expect(score).toMatchObject({ type: HIDDEN_FIELD_COMPONENT_TYPE, required: true, defaultValue: '0' });
    expect(hiddenFieldDefaults(definition)).toEqual({ score: '0' });
  });

  it('is never visible, rendered or validated in the browser', () => {
    expect(isComponentVisibleToVisitors({ type: 'hidden' })).toBe(false);
    expect(formInputComponents(definition).map((component) => component.id)).toEqual(['email']);
    const session = createFormSession(definition, { baseUrl: '', storage: createMemoryStorage() });
    expect(session.getSnapshot().step?.components.map((component) => component.id)).toEqual(['email']);
    const [step] = definition.pages;
    if (step?.type !== 'regular') throw new Error('expected a regular step');
    expect(validateFormPage(step, { email: 'ada@example.com' })).toEqual([]);
  });

  it('submits the default value and the values the page sets', async () => {
    const bodies: Array<Record<string, unknown>> = [];
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return new Response(JSON.stringify({ id: 'submission-1' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    });
    const session = createFormSession(definition, { baseUrl: '', storage: createMemoryStorage(), fetchImpl });
    expect(session.getSnapshot().values).toEqual({ score: '0' });
    session.setValue('email', 'ada@example.com');
    session.setValue('score', 72);
    session.setValue('tier', 'gold');
    await session.submit();
    expect(session.getSnapshot().status).toBe('submitted');
    expect(bodies[0]).toMatchObject({ data: { email: 'ada@example.com', score: 72, tier: 'gold' } });
  });

  it('lets initialValues override a hidden default', () => {
    const session = createFormSession(definition, {
      baseUrl: '',
      storage: createMemoryStorage(),
      initialValues: { score: '55' }
    });
    expect(session.getSnapshot().values).toEqual({ score: '55' });
  });
});
