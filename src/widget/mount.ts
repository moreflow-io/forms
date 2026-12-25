import { isRecord } from '@moreflow/sdk-internal/values';
import { getPublicForm, PHONE_COMPONENT_TYPES, type PublicFormDefinition } from '../definition';
import { createFormSession, toFormSessionError } from '../session';
import type { FormSession, FormSessionSnapshot } from '../session-types';
import { button, node } from './dom';
import { type RenderedField, renderField, renderThankYou } from './fields';
import { labels } from './i18n';
import { loadPhoneEngine } from './phone-engine';
import { applyFormStyle, styles } from './styles';
import type { MoreflowFormWidgetHandle, MoreflowFormWidgetOptions } from './types';

/** Options that change how the widget looks or reports, and so keep what the visitor entered. */
const liveOptions = new Set(['theme', 'onReady', 'onStep', 'onSubmitted', 'onError', 'acquisitionTracking']);

/** Renders the published form into `el`'s shadow root and runs it until `destroy()`. */
export function mountMoreflowForm(el: HTMLElement, options: MoreflowFormWidgetOptions): MoreflowFormWidgetHandle {
  const root = el.shadowRoot ?? el.attachShadow({ mode: 'open' });
  const container = node('div');
  root.replaceChildren(node('style', '', styles), container);
  const current = { ...options };
  let run = start(el, container, current);
  let destroyed = false;
  return {
    update(next) {
      if (destroyed) return;
      const changed = Object.entries(next).filter(([key, value]) => Reflect.get(current, key) !== value);
      Object.assign(current, next);
      if (changed.some(([key]) => !liveOptions.has(key))) {
        run.stop();
        run = start(el, container, current);
      } else if (changed.length) run.restyle();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      run.stop();
      root.replaceChildren();
    },
  };
}

function start(el: HTMLElement, container: HTMLElement, options: MoreflowFormWidgetOptions) {
  const abort = new AbortController();
  const { signal } = abort;
  const { formId, baseUrl, fetchImpl, formality, messages } = options;
  let definition: PublicFormDefinition | undefined;
  let session: FormSession | undefined;
  let unsubscribe: (() => void) | undefined;
  const language = () =>
    options.locale ?? definition?.language ?? (navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en');
  const restyle = () => applyFormStyle(container, definition?.settings, options.theme);

  /** Returns false when a listener called `preventDefault()`. */
  function emit<T>(name: string, detail: T, callback?: (detail: T) => void) {
    if (signal.aborted) return false;
    const event = new CustomEvent(`moreflow:form-${name}`, {
      detail,
      bubbles: true,
      composed: true,
      cancelable: name === 'submitted',
    });
    const allowed = el.dispatchEvent(event);
    if (!signal.aborted) callback?.(detail);
    return allowed;
  }

  function show(...children: Node[]) {
    container.lang = language();
    container.replaceChildren(...children);
  }

  async function load() {
    const t = labels[language()];
    const status = node('p', 'muted', t.loading);
    status.role = 'status';
    restyle();
    show(status);
    try {
      definition = options.definition ?? (await getPublicForm({ formId, baseUrl, fetchImpl, signal }));
      const hasPhone = definition.pages.some(
        (page) => page.type === 'regular' && page.components.some(({ type }) => PHONE_COMPONENT_TYPES.has(type))
      );
      if (hasPhone) await loadPhoneEngine();
      if (signal.aborted) return;
      session = createFormSession(definition, {
        baseUrl,
        fetchImpl,
        formality,
        messages,
        language: options.locale,
        defaultCountry: options.defaultCountry,
        initialValues: options.initialValues,
        acquisitionTracking: () => {
          const setting = options.acquisitionTracking;
          return typeof setting === 'function' ? setting() : setting === true;
        },
      });
    } catch (cause) {
      if (signal.aborted) return;
      const error = toFormSessionError(cause, { language: language(), formality, messages });
      const alert = node('p', 'alert', error.message);
      alert.role = 'alert';
      show(node('div', 'stack', alert, ...(error.retryable ? [button(t.retry, () => void load())] : [])));
      emit('error', { formId, code: error.code, message: error.message }, options.onError);
      return;
    }
    restyle();
    present(session);
    emit('ready', { formId }, options.onReady);
  }

  function present(form: FormSession) {
    const t = labels[form.getSnapshot().language];
    let view = '';
    let refresh: (state: FormSessionSnapshot) => void = () => undefined;
    let releaseTurnstile: (() => void) | undefined;
    let reported: unknown;
    let focused: string | undefined;

    function dropTurnstile() {
      releaseTurnstile?.();
      releaseTurnstile = undefined;
    }

    function render() {
      if (signal.aborted) return;
      const state = form.getSnapshot();
      const next =
        state.status === 'submitted' || state.status === 'verifying' ? state.status : `step-${state.stepIndex}`;
      if (next !== view) {
        const first = !view;
        view = next;
        focused = undefined;
        dropTurnstile();
        const build = state.status === 'submitted' ? thankYou : state.status === 'verifying' ? verify : step;
        const { element, focus, refresh: apply } = build(state);
        refresh = apply;
        show(element);
        // A visitor who moved on starts at the new content; a page that just loaded keeps its focus.
        if (!first && !state.focusComponentId) focus?.focus();
        if (!first && next.startsWith('step-'))
          emit('step', { formId, stepIndex: state.stepIndex, stepCount: state.steps.length }, options.onStep);
      }
      refresh(state);
      if (state.error && state.error !== reported)
        emit('error', { formId, code: state.error.code, message: state.error.message }, options.onError);
      reported = state.error;
    }

    function step(state: FormSessionSnapshot) {
      const fields = new Map<string, RenderedField>();
      const element = node('form');
      element.noValidate = true;
      if (state.steps.length > 1) {
        const text = t.step(state.stepIndex + 1, state.steps.length);
        const bar = node('progress');
        bar.value = (state.stepIndex + 1) / state.steps.length;
        bar.ariaHidden = 'true';
        element.append(node('div', 'field', node('span', 'step', text), bar));
      }
      const heading = node('h2', '', state.step?.title ?? '');
      heading.tabIndex = -1;
      if (state.step?.title && state.steps.length > 1) element.append(heading);
      for (const component of state.step?.components ?? []) {
        const field = renderField(component, form, t, options.privacyUrl);
        if (!field) continue;
        if (field instanceof HTMLElement) element.append(field);
        else {
          fields.set(component.id, field);
          element.append(field.element);
        }
      }

      const trap = node('input');
      trap.name = state.honeypot.name;
      trap.tabIndex = -1;
      trap.autocomplete = 'off';
      trap.value = state.honeypot.value;
      trap.addEventListener('input', () => form.setHoneypot(trap.value));
      const trapBox = node('div', '', trap);
      trapBox.hidden = true;
      trapBox.inert = true;
      trapBox.ariaHidden = 'true';

      const alert = node('p', 'alert');
      alert.role = 'alert';
      const { settings } = state.definition;
      const submit = node('button', 'primary', state.isLastStep ? state.labels.submit : state.labels.continue);
      submit.type = 'submit';
      submit.classList.toggle('wide', settings.submitButtonWidth === 'full');
      submit.classList.toggle('upper', settings.submitButtonUppercase === true);
      submit.classList.toggle('bold', settings.submitButtonBold === true);
      const row = node('div', 'row');
      if (!state.isFirstStep) row.append(button(t.back, () => form.back()));
      row.append(submit);
      // Turnstile renders in the page itself: its script does not support a shadow root.
      element.append(trapBox, node('slot'), alert, row);
      element.addEventListener('submit', (event) => {
        event.preventDefault();
        void form.next();
      });

      return {
        element,
        focus: heading.isConnected || heading.parentNode ? heading : (fields.values().next().value ?? heading),
        refresh(now: FormSessionSnapshot) {
          for (const [id, field] of fields) field.setIssue(now.issues[id]?.message);
          const message = now.error?.message ?? '';
          if (alert.textContent !== message) alert.textContent = message;
          const busy = now.status === 'submitting';
          submit.disabled = busy;
          element.ariaBusy = String(busy);
          if (now.turnstile.enabled && now.isLastStep) mountTurnstile();
          else dropTurnstile();
          if (now.focusComponentId !== focused) {
            focused = now.focusComponentId;
            if (focused) fields.get(focused)?.focus();
          }
        },
      };
    }

    function mountTurnstile() {
      if (releaseTurnstile) return;
      const box = node('div');
      el.append(box);
      let unmount: (() => void) | undefined;
      let released = false;
      releaseTurnstile = () => {
        released = true;
        unmount?.();
        box.remove();
      };
      void form.turnstile.mount(box).then((cleanup) => {
        if (released) cleanup();
        else unmount = cleanup;
      });
    }

    function verify() {
      const element = node('form');
      element.noValidate = true;
      const intro = node('p');
      intro.role = 'status';
      const input = node('input');
      input.id = 'verification-code';
      input.autocomplete = 'one-time-code';
      input.inputMode = 'numeric';
      input.addEventListener('input', () => form.phoneVerification.setCode(input.value.trim()));
      const caption = node('label', '', t.code);
      caption.htmlFor = input.id;
      const alert = node('p', 'alert');
      alert.role = 'alert';
      const confirm = node('button', 'primary', t.verify);
      confirm.type = 'submit';
      const resend = button(t.resend, () => void form.phoneVerification.resend());
      const row = node('div', 'row', button(t.changeNumber, form.phoneVerification.changeNumber), resend, confirm);
      element.append(intro, node('div', 'field', caption, input), alert, row);
      element.addEventListener('submit', (event) => {
        event.preventDefault();
        void form.phoneVerification.verify();
      });
      return {
        element,
        focus: input,
        refresh({ phoneVerification }: FormSessionSnapshot) {
          if (!phoneVerification) return;
          const { status, phoneNumber, error, code } = phoneVerification;
          const text = phoneNumber && status !== 'sending' ? t.codeSent(phoneNumber) : t.codeSending;
          if (intro.textContent !== text) intro.textContent = text;
          if (!code && status === 'code_sent' && !error) input.value = '';
          const message = error?.message ?? '';
          if (alert.textContent !== message) alert.textContent = message;
          confirm.disabled = status !== 'code_sent';
          resend.disabled = status !== 'code_sent';
        },
      };
    }

    function thankYou(state: FormSessionSnapshot) {
      const element = renderThankYou(form, t);
      const { submission, redirectUrl } = state.result ?? {};
      const submissionId = isRecord(submission) && typeof submission.id === 'string' ? submission.id : undefined;
      queueMicrotask(() => {
        const proceed = emit('submitted', { formId, submissionId, redirectUrl }, options.onSubmitted);
        if (proceed && redirectUrl) window.location.assign(redirectUrl);
      });
      return { element, focus: element, refresh: () => undefined };
    }

    unsubscribe = form.subscribe(render);
    signal.addEventListener('abort', dropTurnstile, { once: true });
    render();
  }

  void load();
  return {
    restyle,
    stop() {
      abort.abort();
      unsubscribe?.();
      session?.dispose();
    },
  };
}
