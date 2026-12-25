import { isRecord } from '@moreflow/sdk-internal/values';
import { CONSENT_COMPONENT_TYPES, PHONE_COMPONENT_TYPES, type PublicFormComponent } from '../definition';
import type { JsonValue } from '../json';
import type { FormSession, FormSessionSmsConsent } from '../session-types';
import { httpUrl, image, link, node } from './dom';
import type { Labels } from './i18n';

export interface RenderedField {
  element: HTMLElement;
  /** Shows or clears the field's validation message. */
  setIssue(message: string | undefined): void;
  focus(): void;
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const autocomplete: Record<string, AutoFill> = {
  email: 'email',
  phone: 'tel',
  phone_number: 'tel',
  first_name: 'given-name',
  last_name: 'family-name',
  company: 'organization',
  country: 'country-name',
};
const addressParts = [
  ['street', 'street-address'],
  ['postal', 'postal-code'],
  ['city', 'address-level2'],
  ['state', 'address-level1'],
  ['country', 'country-name'],
] as const;
/** More options than this read better as a select than as a list of cards. */
const maxChoiceCards = 8;

function inputType(type: string) {
  if (type === 'email' || type === 'number' || type === 'date') return type;
  return PHONE_COMPONENT_TYPES.has(type) ? 'tel' : 'text';
}

/** Renders one component, or undefined when it shows nothing (as on the hosted form). */
export function renderField(
  component: PublicFormComponent,
  session: FormSession,
  t: Labels,
  privacyUrl: string | undefined
): RenderedField | HTMLElement | undefined {
  const { id, type, required } = component;
  const value = session.getSnapshot().values[id];
  const label = session.message(component.label);
  const text = (key: string) => (typeof component.raw[key] === 'string' ? component.raw[key] : '');
  if (type === 'heading') return node('h3', '', session.message(text('content')) || label);
  if (type === 'separator') return node('hr');
  if (type === 'image') return image(text('src'), text('alt'));
  if (type === 'spacing' || type === 'video' || type === 'iframe') return undefined;

  const issue = node('p', 'issue');
  issue.id = `${id}-issue`;
  issue.hidden = true;
  const controls: Control[] = [];
  const set = (next: JsonValue | undefined) => session.setValue(id, next);
  const blur = () => session.blur(id);
  const finish = (element: HTMLElement): RenderedField => ({
    element,
    setIssue(message) {
      // Rewriting identical text would announce it again.
      if ((issue.textContent ?? '') === (message ?? '')) return;
      issue.textContent = message ?? '';
      issue.hidden = !message;
      for (const control of controls) {
        control.setAttribute('aria-invalid', String(Boolean(message)));
        if (message) control.setAttribute('aria-describedby', issue.id);
        else control.removeAttribute('aria-describedby');
      }
    },
    focus: () => controls[0]?.focus(),
  });
  const labelText = () => {
    if (!required) return [label];
    const star = node('span', 'req', ' *');
    star.ariaHidden = 'true';
    return [label, star];
  };
  const caption = component.showLabel === false ? [] : labelText();

  if (CONSENT_COMPONENT_TYPES.has(type)) {
    const isPrivacy = type === 'privacy_policy' || type === 'privacy_checkbox';
    const copy =
      type === 'marketing_consent'
        ? session.marketingConsentText()
        : isPrivacy && session.getSnapshot().companyName
          ? session.message('forms.privacy.consentLabel')
          : session.message(component.checkboxText ?? component.label);
    if (!copy) return undefined;
    const input = node('input');
    input.type = 'checkbox';
    input.id = id;
    input.name = id;
    input.required = required;
    input.checked = value === true;
    input.addEventListener('change', () => set(input.checked));
    controls.push(input);
    const wording = node('span', '', copy);
    if (required) wording.append(node('span', 'req', ' *'));
    const row = node('label', 'check', input, wording);
    const field = node('div', 'field', row);
    const url = isPrivacy ? httpUrl(privacyUrl) : undefined;
    if (url) field.append(link(url, t.privacyPolicy));
    field.append(issue);
    return finish(field);
  }

  const placeholder = component.showPlaceholder === false ? '' : session.message(component.placeholder);
  const multiple = type === 'checkbox' || (type === 'multiple_choice' && component.raw.multipleSelect === true);
  const options = component.options ?? [];
  const isChoice = type === 'dropdown' || type === 'multiple_choice' || type === 'checkbox';

  if (isChoice && (multiple || options.length <= maxChoiceCards)) {
    const group = node('fieldset', '');
    group.append(node('legend', '', ...(caption.length ? caption : [])));
    if (!caption.length) group.ariaLabel = label;
    const chosen = new Set(Array.isArray(value) ? value : [value]);
    for (const option of options) {
      const input = node('input');
      input.type = multiple ? 'checkbox' : 'radio';
      input.name = id;
      input.value = option.value;
      input.checked = chosen.has(option.value);
      input.required = required && !multiple;
      input.addEventListener('change', () =>
        set(
          multiple
            ? controls.flatMap((control) =>
                control instanceof HTMLInputElement && control.checked ? [control.value] : []
              )
            : option.value
        )
      );
      controls.push(input);
      group.append(node('label', 'choice', input, node('span', '', session.message(option.label))));
    }
    group.append(issue);
    return finish(group);
  }

  if (type === 'address') {
    const group = node('fieldset');
    group.append(node('legend', '', ...caption));
    if (!caption.length) group.ariaLabel = label;
    const grid = node('div', 'grid');
    const current = isRecord(value) ? value : {};
    const parts = addressParts.map(([part, fill]) => {
      const input = node('input');
      input.name = `${id}.${part}`;
      input.autocomplete = fill;
      input.required = required && part !== 'state' && part !== 'country';
      input.value = typeof current[part] === 'string' ? current[part] : '';
      controls.push(input);
      grid.append(node('label', 'field', t[part], input));
      return [part, input] as const;
    });
    for (const [, input] of parts) {
      input.addEventListener('input', () => {
        const filled = parts.some(([, control]) => control.value.trim());
        set(filled ? Object.fromEntries(parts.map(([part, control]) => [part, control.value.trim()])) : undefined);
      });
    }
    group.append(grid, issue);
    return finish(group);
  }

  let control: Control;
  if (isChoice) {
    const select = node('select');
    select.append(new Option(placeholder || t.choose, ''));
    for (const option of options) select.append(new Option(session.message(option.label), option.value));
    control = select;
  } else if (type === 'textarea') {
    control = node('textarea');
    control.placeholder = placeholder;
  } else {
    control = node('input');
    control.type = inputType(type);
    control.placeholder = placeholder;
    if (type === 'number') control.step = 'any';
  }
  control.id = id;
  control.name = id;
  control.required = required;
  const fill = autocomplete[type];
  if (fill) control.autocomplete = fill;
  control.value = typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  control.addEventListener(control instanceof HTMLSelectElement ? 'change' : 'input', () => {
    if (!control.value) set(undefined);
    else set(type === 'number' ? Number(control.value) : control.value);
  });
  control.addEventListener('blur', blur);
  controls.push(control);
  const field = node('div', 'field');
  if (caption.length) {
    const head = node('label', '', ...caption);
    head.htmlFor = id;
    field.append(head);
  } else control.ariaLabel = label;
  field.append(control, issue);
  const sms = session.getSnapshot().smsConsent;
  if (sms?.componentId === id) field.append(...smsConsentBox(sms, session));
  return finish(field);
}

/** The optional SMS checkbox under the phone field, with the text and links exactly as Moreflow stores them. */
function smsConsentBox(sms: FormSessionSmsConsent, session: FormSession): HTMLElement[] {
  const input = node('input');
  input.type = 'checkbox';
  input.name = 'smsConsent';
  input.checked = sms.ticked;
  input.addEventListener('change', () => session.setSmsConsent(input.checked));
  const links = node('p', 'legal', link(sms.termsUrl, sms.terms), ' · ', link(sms.privacyUrl, sms.privacy));
  return [node('label', 'check', input, node('span', '', sms.text)), links];
}

/** The thank-you page's blocks, or the default confirmation when the form has none. */
export function renderThankYou(session: FormSession, t: Labels): HTMLElement {
  const box = node('div', 'stack');
  box.role = 'status';
  box.tabIndex = -1;
  for (const { type, props = {} } of session.getSnapshot().result?.thankYou?.content ?? []) {
    const content = typeof props.content === 'string' ? session.message(props.content) : '';
    if (type === 'heading' && content) box.append(node('h2', '', content));
    else if (type === 'text' && content) box.append(node('p', 'pre', content));
    else if (type === 'divider') box.append(node('hr'));
    else if (type === 'image') box.append(...[image(props.src, props.alt)].filter((img) => img !== undefined));
    else if (type === 'button' && typeof props.text === 'string') {
      const url = httpUrl(props.url);
      if (url && props.url !== '#') box.append(node('div', '', link(url, props.text, 'primary')));
    }
  }
  if (!box.childElementCount) box.append(node('h2', '', t.thanks), node('p', '', t.received));
  return box;
}
