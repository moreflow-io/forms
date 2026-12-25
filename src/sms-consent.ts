import { PHONE_COMPONENT_TYPES, type PublicFormDefinition, type PublicFormRegularPage } from './definition';
import type { FormMessageLanguage } from './messages';
import type { FormSessionSmsConsent, FormSessionSnapshot } from './session-types';
import type { PublicFormSubmissionInput } from './submission';

/** The unticked SMS checkbox of a US seller at the form's first phone field; null for every other form. */
export function smsConsentBox(
  { smsConsent: offer }: PublicFormDefinition,
  steps: readonly PublicFormRegularPage[],
  language: FormMessageLanguage
): FormSessionSmsConsent | null {
  const phone = steps.flatMap((step) => step.components).find(({ type }) => PHONE_COMPONENT_TYPES.has(type));
  if (!offer || !phone) return null;
  const { text, terms, privacy } = offer.texts[language];
  const { termsUrl, privacyUrl } = offer;
  return { componentId: phone.id, text, terms, termsUrl, privacy, privacyUrl, ticked: false };
}

/** What a submission adds: nothing unless the box was offered and ticked and a number is there. */
export function smsConsentInput(
  { smsConsent: offer }: PublicFormDefinition,
  { smsConsent: box, values, language }: FormSessionSnapshot
): Pick<PublicFormSubmissionInput, 'smsConsent'> {
  if (!offer || !box?.ticked || !values[box.componentId]) return {};
  const page = globalThis.location;
  return {
    smsConsent: {
      version: offer.texts[language].version,
      ...(page ? { pageUrl: `${page.origin}${page.pathname}` } : {}),
    },
  };
}
