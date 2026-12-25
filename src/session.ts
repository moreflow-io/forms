import {
  DECLINABLE_CONSENT_COMPONENT_TYPES,
  type PublicFormComponent,
  type PublicFormDefinition,
  hiddenFieldDefaults,
  partitionFormPages,
  phoneVerificationComponents,
} from './definition';
import { missingFieldIdsFromError } from './error';
import type { JsonObject, JsonValue } from './json';
import { type FormCopyOptions, marketingConsentText, resolveFormMessage } from './messages';
import { normalizePhoneNumber } from './phone';
import { checkPhoneVerification, type PhoneVerificationChallenge, sendPhoneVerification } from './phone-verification';
import { challengeSiteKey, errorCode, phoneProofRefused, toFormSessionError } from './session-errors';
import type {
  FormSession,
  FormSessionIssue,
  FormSessionOptions,
  FormSessionPhoneVerification,
  FormSessionSnapshot,
  FormSessionTurnstile,
} from './session-types';
import { smsConsentBox, smsConsentInput } from './sms-consent';
import { submitWithRetry } from './submission';
import { type MountedTurnstile, mountTurnstile } from './turnstile';
import { createTurnstileChallengeOverlay, type TurnstileChallengeOverlay } from './turnstile-challenge-overlay';
import {
  type FormValidationCode,
  type FormValidationIssue,
  missingComponentCode,
  prepareSubmissionData,
  validateComponentValue,
  validateFormPage,
  validateFormValues,
} from './validation';
import { validationMessage } from './validation-messages';

export { toFormSessionError } from './session-errors';
export type {
  FormSession,
  FormSessionError,
  FormSessionIssue,
  FormSessionOptions,
  FormSessionPhoneVerification,
  FormSessionPhoneVerificationActions,
  FormSessionResult,
  FormSessionSmsConsent,
  FormSessionSnapshot,
  FormSessionStatus,
  FormSessionTurnstile,
  FormSessionTurnstileActions,
} from './session-types';

type MutableState = Omit<
  FormSessionSnapshot,
  'definition' | 'language' | 'companyName' | 'steps' | 'step' | 'isFirstStep' | 'isLastStep' | 'progress' | 'labels'
>;

function redirectUrlFrom(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const url = new URL(raw, globalThis.location?.href);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** How long a spam challenge waits for the page to mount a widget container before showing its own overlay. */
const CHALLENGE_CONTAINER_WAIT_MS = 1500;

type SubmitOutcome =
  | { kind: 'submitted'; response: Awaited<ReturnType<typeof submitWithRetry>> }
  | { kind: 'failed'; error: unknown }
  | { kind: 'aborted' };

/** A running spam challenge: the pending `submit()` result and the widget's fallback overlay. */
type ChallengeRun = {
  resolve(submitted: boolean): void;
  timer: ReturnType<typeof setTimeout> | undefined;
  mounted: boolean;
  busy: boolean;
  overlay: TurnstileChallengeOverlay | undefined;
  unmountOverlay: (() => void) | undefined;
};

function initialTurnstile(
  turnstileConfig: PublicFormDefinition['spamProtection']['turnstile'],
  upfrontTurnstile: boolean
): FormSessionTurnstile {
  return {
    enabled: upfrontTurnstile,
    mode: turnstileConfig.mode,
    siteKey: turnstileConfig.siteKey,
    token: null,
    status: upfrontTurnstile ? 'loading' : 'disabled',
    challenge: false,
  };
}

/**
 * A framework-agnostic store that runs a public form for a custom embed: wizard
 * steps, values, localized validation, phone verification, honeypot,
 * Turnstile, submission and the thank-you result. Render from `getSnapshot()`
 * and re-render on `subscribe`; the actions keep the hosted form's rules.
 */
export function createFormSession(definition: PublicFormDefinition, options: FormSessionOptions = {}): FormSession {
  const language = options.language ?? definition.language ?? 'de';
  const companyName = options.companyName ?? definition.companyName;
  const copy: FormCopyOptions = {
    language,
    formality: options.formality,
    messages: options.messages,
  };
  const defaultCountry = options.defaultCountry === undefined ? definition.phoneCountry : options.defaultCountry;
  const visibility = { companyName, defaultCountry };
  const { steps, thankYou } = partitionFormPages(definition, { companyName });
  const verificationComponents = phoneVerificationComponents(definition);

  // A form verifies one phone field; a version published with several proves the first filled one.
  function activeVerificationComponent(
    values: Record<string, JsonValue | undefined> = snapshot.values
  ): PublicFormComponent | undefined {
    if (verificationComponents.length === 0) return undefined;
    return (
      verificationComponents.find((component) => {
        const value = values[component.id];
        return typeof value === 'string' && value.trim() !== '';
      }) ?? verificationComponents[0]
    );
  }
  const turnstileConfig = definition.spamProtection.turnstile;
  // `flag` and `require` show the widget up front; `challenge` only when the server asks for it.
  const upfrontTurnstile =
    Boolean(turnstileConfig.siteKey) && (turnstileConfig.mode === 'flag' || turnstileConfig.mode === 'require');
  const resolve = (value: string | null | undefined) =>
    resolveFormMessage(value, {
      language,
      messages: options.messages,
      ...(companyName ? { params: { companyName } } : {}),
    });
  const labels = {
    submit: resolve(definition.settings.submitButtonText) || resolve('forms.settings.submitButton'),
    continue: resolve(definition.settings.continueButtonText) || resolve('forms.settings.continueButton'),
  };

  let controller = new AbortController();
  let challenge: PhoneVerificationChallenge | undefined;
  let verifiedPhone: string | undefined;
  /** The approved challenge of `verifiedPhone`; the submission sends it as its proof, which the server spends. */
  let verifiedChallengeId: string | undefined;
  let mountedTurnstile: MountedTurnstile | undefined;
  let challengeRun: ChallengeRun | undefined;
  const listeners = new Set<() => void>();

  function initialState(): MutableState {
    const values = { ...hiddenFieldDefaults(definition), ...options.initialValues };
    const verificationComponent = activeVerificationComponent(values);
    return {
      stepIndex: 0,
      values,
      issues: {},
      focusComponentId: undefined,
      status: 'editing',
      error: null,
      phoneVerification: verificationComponent
        ? {
            componentId: verificationComponent.id,
            status: 'idle',
            phoneNumber: undefined,
            code: '',
            expiresAt: undefined,
            error: null,
          }
        : null,
      honeypot: { name: definition.honeypotField, value: '' },
      smsConsent: smsConsentBox(definition, steps, language),
      turnstile: initialTurnstile(turnstileConfig, upfrontTurnstile),
      result: null,
    };
  }

  function snapshotFrom(next: MutableState): FormSessionSnapshot {
    const lastIndex = Math.max(steps.length - 1, 0);
    return {
      ...next,
      definition,
      language,
      companyName,
      steps,
      step: steps[next.stepIndex],
      isFirstStep: next.stepIndex === 0,
      isLastStep: next.stepIndex >= lastIndex,
      progress: next.status === 'submitted' ? 1 : steps.length > 0 ? next.stepIndex / steps.length : 0,
      labels,
    };
  }

  let snapshot = snapshotFrom(initialState());

  function update(patch: Partial<MutableState>) {
    snapshot = snapshotFrom({ ...snapshot, ...patch });
    for (const listener of listeners) listener();
  }

  const sessionError = (error: unknown) => toFormSessionError(error, copy);

  function issueFor(component: { id: string; type: string }, code: FormValidationCode): FormSessionIssue {
    return {
      componentId: component.id,
      componentType: component.type,
      code,
      message: validationMessage({ code }, copy),
    };
  }

  function issueMap(issues: readonly FormValidationIssue[]) {
    return Object.fromEntries(
      issues.map((issue) => [
        issue.componentId,
        issueFor({ id: issue.componentId, type: issue.componentType }, issue.code),
      ])
    );
  }

  function stepIndexOf(componentId: string): number {
    const index = steps.findIndex((step) => step.components.some((component) => component.id === componentId));
    return index === -1 ? snapshot.stepIndex : index;
  }

  function componentById(componentId: string): PublicFormComponent | undefined {
    for (const step of steps) {
      const component = step.components.find((candidate) => candidate.id === componentId);
      if (component) return component;
    }
    return undefined;
  }

  function verification(patch: Partial<FormSessionPhoneVerification>) {
    return snapshot.phoneVerification ? { ...snapshot.phoneVerification, ...patch } : null;
  }

  /** The values to submit: untouched visible consent boxes that grant consent are an explicit decline. */
  function submissionData(): JsonObject {
    const values: Record<string, JsonValue | undefined> = { ...snapshot.values };
    for (const step of steps) {
      for (const component of step.components) {
        if (DECLINABLE_CONSENT_COMPONENT_TYPES.has(component.type) && values[component.id] === undefined) {
          values[component.id] = false;
        }
      }
    }
    // Phone values become E.164, so a verified number submits exactly as it was checked.
    return prepareSubmissionData(definition, values, visibility);
  }

  function verificationPhone(): string | undefined {
    const component = activeVerificationComponent();
    if (!component) return undefined;
    const value = snapshot.values[component.id];
    if (typeof value !== 'string') return undefined;
    const phone = normalizePhoneNumber(value, { defaultCountry });
    return phone.status === 'valid' ? phone.e164 : undefined;
  }

  function resetTurnstileToken() {
    if (!snapshot.turnstile.enabled) return;
    mountedTurnstile?.reset();
    update({ turnstile: { ...snapshot.turnstile, token: null, status: 'loading' } });
  }

  /** One submission request; `challengeSupported` tells the server this session can show a spam challenge. */
  async function requestSubmit(challengeSupported: boolean): Promise<SubmitOutcome> {
    // Each request owns its signal: reset() or dispose() aborts this one, never a later request's.
    const signal = controller.signal;
    const token = snapshot.turnstile.token;
    try {
      const response = await submitWithRetry({
        formId: definition.formId,
        input: {
          data: submissionData(),
          fieldMatching: definition.fieldMatching.map((match) => ({ ...match })),
          locale: language,
          spam: {
            honeypot: snapshot.honeypot.value,
            ...(token ? { turnstileToken: token } : {}),
            ...(challengeSupported ? { challengeSupported: true } : {}),
          },
          ...(options.utmParams ? { utmParams: options.utmParams } : {}),
          ...(options.consent ? { consent: options.consent } : {}),
          ...smsConsentInput(definition, snapshot),
          ...(verifiedChallengeId && verificationPhone() === verifiedPhone
            ? { phoneVerification: { challengeId: verifiedChallengeId } }
            : {}),
        },
        acquisitionTracking: options.acquisitionTracking,
        trackingCapture: options.trackingCapture,
        baseUrl: options.baseUrl,
        token: options.token,
        headers: options.headers,
        fetchImpl: options.fetchImpl,
        storage: options.storage,
        maxAttempts: options.maxAttempts,
        signal,
      });
      return signal.aborted ? { kind: 'aborted' } : { kind: 'submitted', response };
    } catch (error) {
      return signal.aborted ? { kind: 'aborted' } : { kind: 'failed', error };
    }
  }

  function completeSubmission(response: Awaited<ReturnType<typeof submitWithRetry>>) {
    update({
      status: 'submitted',
      result: {
        submission: response.data,
        idempotencyKey: response.idempotencyKey,
        replayed: response.replayed,
        thankYou,
        redirectUrl: redirectUrlFrom(definition.settings.thankYouPageUrl),
      },
    });
  }

  function failSubmission(error: unknown) {
    const code = errorCode(error);
    if (code === 'ANTI_SPAM_INVALID' || code === 'ANTI_SPAM_REQUIRED') resetTurnstileToken();
    const verificationComponent = activeVerificationComponent();
    if (phoneProofRefused(error) && verificationComponent) {
      // The server refused or already spent the proof: the next submit verifies the number again.
      verifiedPhone = undefined;
      verifiedChallengeId = undefined;
      update({
        phoneVerification: verification({
          componentId: verificationComponent.id,
          status: 'idle',
          phoneNumber: undefined,
        }),
      });
    }
    const missing = missingFieldIdsFromError(error).flatMap((id) => {
      const component = componentById(id);
      return component ? [issueFor(component, missingComponentCode(component.type))] : [];
    });
    const firstMissing = missing[0];
    update({
      status: 'editing',
      error: sessionError(error),
      ...(firstMissing
        ? {
            issues: { ...snapshot.issues, ...Object.fromEntries(missing.map((issue) => [issue.componentId, issue])) },
            stepIndex: stepIndexOf(firstMissing.componentId),
            focusComponentId: firstMissing.componentId,
          }
        : {}),
    });
  }

  async function performSubmit(): Promise<boolean> {
    update({ status: 'submitting', error: null });
    const outcome = await requestSubmit(true);
    if (outcome.kind === 'aborted') return false;
    if (outcome.kind === 'submitted') {
      completeSubmission(outcome.response);
      return true;
    }
    const siteKey = challengeSiteKey(outcome.error);
    if (siteKey) return startChallenge(siteKey);
    failSubmission(outcome.error);
    return false;
  }

  /**
   * Shows one Turnstile check the server asked for and resolves once the
   * resubmission finished. The page renders the widget while
   * `turnstile.enabled`; without a container the session shows its own overlay.
   */
  function startChallenge(siteKey: string): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const run: ChallengeRun = {
        resolve,
        timer: undefined,
        mounted: false,
        busy: false,
        overlay: undefined,
        unmountOverlay: undefined,
      };
      challengeRun = run;
      run.timer = setTimeout(() => showChallengeOverlay(run), CHALLENGE_CONTAINER_WAIT_MS);
      update({
        status: 'submitting',
        turnstile: {
          enabled: true,
          mode: turnstileConfig.mode,
          siteKey,
          token: null,
          status: 'loading',
          challenge: true,
        },
      });
    });
  }

  function showChallengeOverlay(run: ChallengeRun) {
    run.timer = undefined;
    if (challengeRun !== run || run.mounted) return;
    const overlay = createTurnstileChallengeOverlay(language);
    if (!overlay) {
      void failChallenge();
      return;
    }
    run.overlay = overlay;
    void mountWidget(overlay.container).then((unmount) => {
      if (challengeRun === run && run.overlay === overlay) run.unmountOverlay = unmount;
      else unmount();
    });
  }

  /** Drops the challenge state and its overlay; the pending `submit()` result is the caller's to settle. */
  function endChallenge(run: ChallengeRun) {
    if (run.timer) clearTimeout(run.timer);
    run.unmountOverlay?.();
    run.overlay?.remove();
    if (challengeRun === run) challengeRun = undefined;
    update({ turnstile: initialTurnstile(turnstileConfig, upfrontTurnstile) });
  }

  /** The challenge token arrived: resubmit with it. */
  async function continueChallenge() {
    const run = challengeRun;
    if (!run || run.busy || !snapshot.turnstile.token) return;
    run.busy = true;
    const outcome = await requestSubmit(true);
    run.busy = false;
    if (challengeRun !== run || outcome.kind === 'aborted') return;
    if (
      outcome.kind === 'failed' &&
      (errorCode(outcome.error) === 'ANTI_SPAM_INVALID' || challengeSiteKey(outcome.error))
    ) {
      // Turnstile refused the token: let the visitor solve a fresh check.
      mountedTurnstile?.reset();
      update({ turnstile: { ...snapshot.turnstile, token: null, status: 'loading' } });
      return;
    }
    endChallenge(run);
    if (outcome.kind === 'submitted') completeSubmission(outcome.response);
    else failSubmission(outcome.error);
    run.resolve(outcome.kind === 'submitted');
  }

  /**
   * The widget failed: resubmit once without challenge support, so the server
   * keeps the lead for spam review instead of the visitor losing it.
   */
  async function failChallenge() {
    const run = challengeRun;
    if (!run || run.busy) return;
    run.busy = true;
    endChallenge(run);
    const outcome = await requestSubmit(false);
    if (outcome.kind === 'submitted') completeSubmission(outcome.response);
    else if (outcome.kind === 'failed') failSubmission(outcome.error);
    run.resolve(outcome.kind === 'submitted');
  }

  function cancelChallenge() {
    const run = challengeRun;
    if (!run) return;
    endChallenge(run);
    update({ status: 'editing' });
    run.resolve(false);
  }

  async function mountWidget(container: HTMLElement): Promise<() => void> {
    if (!snapshot.turnstile.enabled) return () => undefined;
    if (challengeRun) {
      challengeRun.mounted = true;
      if (challengeRun.timer) clearTimeout(challengeRun.timer);
      challengeRun.timer = undefined;
    }
    try {
      const widget = await mountTurnstile(container, {
        siteKey: snapshot.turnstile.siteKey,
        onToken: (token) => {
          update({ turnstile: { ...snapshot.turnstile, token, status: 'ready' } });
          void continueChallenge();
        },
        onExpired: () => update({ turnstile: { ...snapshot.turnstile, token: null, status: 'loading' } }),
        onError: () => {
          update({ turnstile: { ...snapshot.turnstile, token: null, status: 'error' } });
          void failChallenge();
        },
      });
      mountedTurnstile = widget;
      return () => {
        widget.destroy();
        if (mountedTurnstile === widget) mountedTurnstile = undefined;
      };
    } catch (error) {
      if (challengeRun) {
        void failChallenge();
        return () => undefined;
      }
      update({
        turnstile: { ...snapshot.turnstile, status: 'error' },
        error: sessionError(error),
      });
      return () => undefined;
    }
  }

  async function sendCode(): Promise<boolean> {
    const verificationComponent = activeVerificationComponent();
    const state = snapshot.phoneVerification;
    if (!verificationComponent || !state || state.status === 'sending' || state.status === 'checking') {
      return false;
    }
    const phoneNumber = verificationPhone();
    if (!phoneNumber) {
      update({
        status: 'editing',
        stepIndex: stepIndexOf(verificationComponent.id),
        issues: {
          ...snapshot.issues,
          [verificationComponent.id]: issueFor(
            verificationComponent,
            snapshot.values[verificationComponent.id] ? 'INVALID_PHONE_NUMBER' : 'REQUIRED'
          ),
        },
        focusComponentId: verificationComponent.id,
      });
      return false;
    }
    const pendingSubmit = snapshot.status === 'verifying';
    const signal = controller.signal;
    update({
      phoneVerification: verification({
        componentId: verificationComponent.id,
        status: 'sending',
        error: null,
      }),
    });
    try {
      const sent = await sendPhoneVerification({
        challengeBaseUrl: options.challengeBaseUrl,
        challengeTitle: options.challengeTitle,
        getChallengeToken: options.getChallengeToken,
        formId: definition.formId,
        phoneNumber,
        defaultCountry,
        baseUrl: options.baseUrl,
        token: options.token,
        headers: options.headers,
        fetchImpl: options.fetchImpl,
        signal,
      });
      if (signal.aborted) return false;
      challenge = sent;
      update({
        phoneVerification: verification({
          status: 'code_sent',
          phoneNumber: sent.phoneNumber,
          expiresAt: sent.expiresAt,
          code: '',
          error: null,
        }),
      });
      return true;
    } catch (error) {
      if (signal.aborted) return false;
      const failure = sessionError(error);
      if (challenge) {
        // A resend failed: keep the code panel open and show the error there.
        update({ phoneVerification: verification({ status: 'code_sent', error: failure }) });
      } else {
        update({
          status: 'editing',
          error: pendingSubmit ? failure : snapshot.error,
          phoneVerification: verification({ status: 'idle', error: failure }),
        });
      }
      return false;
    }
  }

  async function verify(code?: string): Promise<boolean> {
    const state = snapshot.phoneVerification;
    if (!state || !challenge || state.status === 'checking' || state.status === 'sending') {
      return false;
    }
    const enteredCode = code ?? state.code;
    const signal = controller.signal;
    const checkedChallengeId = challenge.challengeId;
    update({ phoneVerification: verification({ status: 'checking', code: enteredCode, error: null }) });
    try {
      const result = await checkPhoneVerification({
        formId: definition.formId,
        phoneNumber: challenge.phoneNumber,
        challengeId: challenge.challengeId,
        code: enteredCode,
        baseUrl: options.baseUrl,
        token: options.token,
        headers: options.headers,
        fetchImpl: options.fetchImpl,
        signal,
      });
      if (signal.aborted) return false;
      verifiedPhone = result.phoneNumber;
      verifiedChallengeId = checkedChallengeId;
      challenge = undefined;
      update({
        phoneVerification: verification({ status: 'verified', phoneNumber: result.phoneNumber, code: '' }),
      });
    } catch (error) {
      if (signal.aborted) return false;
      update({ phoneVerification: verification({ status: 'code_sent', error: sessionError(error) }) });
      return false;
    }
    return snapshot.status === 'verifying' ? performSubmit() : true;
  }

  function changeNumber() {
    const verificationComponent = activeVerificationComponent();
    if (!verificationComponent) return;
    challenge = undefined;
    update({
      status: snapshot.status === 'verifying' ? 'editing' : snapshot.status,
      stepIndex: stepIndexOf(verificationComponent.id),
      focusComponentId: verificationComponent.id,
      phoneVerification: verification({
        componentId: verificationComponent.id,
        status: 'idle',
        phoneNumber: undefined,
        code: '',
        expiresAt: undefined,
        error: null,
      }),
    });
  }

  async function submit(): Promise<boolean> {
    if (snapshot.status !== 'editing') return false;
    const issues = validateFormValues(definition, snapshot.values, visibility);
    const first = issues[0];
    if (first) {
      update({
        issues: issueMap(issues),
        stepIndex: stepIndexOf(first.componentId),
        focusComponentId: first.componentId,
      });
      return false;
    }
    update({ issues: {}, focusComponentId: undefined, error: null });
    if (upfrontTurnstile && turnstileConfig.mode === 'require' && !snapshot.turnstile.token) {
      update({ error: sessionError({ code: 'ANTI_SPAM_REQUIRED' }) });
      return false;
    }
    const verificationComponent = activeVerificationComponent();
    const phone = verificationPhone();
    if (verificationComponent && phone && phone !== verifiedPhone) {
      update({
        status: 'verifying',
        phoneVerification: verification({ componentId: verificationComponent.id }),
      });
      await sendCode();
      return false;
    }
    return performSubmit();
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setValue(componentId, value) {
      const { [componentId]: _cleared, ...issues } = snapshot.issues;
      const nextValues = { ...snapshot.values, [componentId]: value };
      const patch: Partial<MutableState> = {
        values: nextValues,
        issues,
        focusComponentId: undefined,
      };
      const nextVerificationComponent = activeVerificationComponent(nextValues);
      if (nextVerificationComponent && snapshot.phoneVerification) {
        const componentChanged = snapshot.phoneVerification.componentId !== nextVerificationComponent.id;
        if (snapshot.phoneVerification.status === 'verified') {
          const nextValue = nextValues[nextVerificationComponent.id];
          const phone = typeof nextValue === 'string' ? normalizePhoneNumber(nextValue, { defaultCountry }) : undefined;
          if (phone?.status !== 'valid' || phone.e164 !== verifiedPhone) {
            verifiedPhone = undefined;
            verifiedChallengeId = undefined;
            patch.phoneVerification = verification({
              componentId: nextVerificationComponent.id,
              status: 'idle',
              phoneNumber: undefined,
            });
          } else if (componentChanged) {
            patch.phoneVerification = verification({ componentId: nextVerificationComponent.id });
          }
        } else if (componentChanged) {
          patch.phoneVerification = verification({ componentId: nextVerificationComponent.id });
        }
      }
      update(patch);
    },
    blur(componentId) {
      const component = componentById(componentId);
      const value = snapshot.values[componentId];
      if (!component || value === undefined || value === '') return;
      const issue = validateComponentValue(component, value, visibility);
      const { [componentId]: _previous, ...issues } = snapshot.issues;
      update({ issues: issue ? { ...issues, [componentId]: issueFor(component, issue.code) } : issues });
    },
    async next() {
      if (snapshot.status !== 'editing') return false;
      const step = snapshot.step;
      if (step) {
        const issues = validateFormPage(step, snapshot.values, visibility);
        const first = issues[0];
        if (first) {
          update({ issues: issueMap(issues), focusComponentId: first.componentId });
          return false;
        }
      }
      if (snapshot.isLastStep) return submit();
      update({ stepIndex: snapshot.stepIndex + 1, issues: {}, focusComponentId: undefined, error: null });
      return true;
    },
    back() {
      if (snapshot.status === 'verifying') {
        changeNumber();
        return true;
      }
      if (snapshot.status !== 'editing' || snapshot.stepIndex === 0) return false;
      update({ stepIndex: snapshot.stepIndex - 1, focusComponentId: undefined, error: null });
      return true;
    },
    submit,
    reset() {
      controller.abort();
      controller = new AbortController();
      challenge = undefined;
      verifiedPhone = undefined;
      verifiedChallengeId = undefined;
      cancelChallenge();
      mountedTurnstile?.reset();
      update(initialState());
    },
    setHoneypot(value) {
      update({ honeypot: { ...snapshot.honeypot, value } });
    },
    setSmsConsent: (ticked) => update({ smsConsent: snapshot.smsConsent && { ...snapshot.smsConsent, ticked } }),
    phoneVerification: {
      sendCode,
      setCode(code) {
        update({ phoneVerification: verification({ code, error: null }) });
      },
      verify,
      resend: sendCode,
      changeNumber,
    },
    turnstile: {
      mount: mountWidget,
      setToken(token) {
        if (!snapshot.turnstile.enabled) return;
        update({ turnstile: { ...snapshot.turnstile, token, status: token ? 'ready' : 'loading' } });
        if (token) void continueChallenge();
      },
      fail() {
        if (!snapshot.turnstile.enabled) return;
        update({ turnstile: { ...snapshot.turnstile, token: null, status: 'error' } });
        void failChallenge();
      },
    },
    message: resolve,
    marketingConsentText: () => marketingConsentText({ companyName, language }),
    dispose() {
      // The session stays usable afterwards (React StrictMode remounts reuse it).
      controller.abort();
      controller = new AbortController();
      cancelChallenge();
      mountedTurnstile?.destroy();
      mountedTurnstile = undefined;
    },
  };
}
