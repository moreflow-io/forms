import type { CountryCode } from 'libphonenumber-js';
import { mountMoreflowForm } from './mount';
import type { MoreflowFormElement, MoreflowFormSettings, MoreflowFormTheme, MoreflowFormWidgetHandle } from './types';

const attributes = {
  formId: 'form-id',
  locale: 'locale',
  formality: 'formality',
  theme: 'theme',
  baseUrl: 'base-url',
  privacyUrl: 'privacy-url',
  defaultCountry: 'default-country',
};
const allowed: Record<string, readonly string[]> = {
  locale: ['de', 'en'],
  formality: ['formal', 'informal'],
  theme: ['light', 'dark', 'auto'],
};
const properties = [
  'initialValues',
  'messages',
  'definition',
  'acquisitionTracking',
  'fetchImpl',
  'onReady',
  'onStep',
  'onSubmitted',
  'onError',
] as const;

/** Registers `<moreflow-form form-id="…">`. Safe to call twice and during server rendering. */
export function defineMoreflowFormElement(tagName = 'moreflow-form'): CustomElementConstructor | undefined {
  if (typeof customElements === 'undefined' || typeof HTMLElement === 'undefined') return;
  const existing = customElements.get(tagName);
  if (existing) return existing;
  class Form extends HTMLElement implements MoreflowFormElement {
    static observedAttributes = [...Object.values(attributes), 'acquisition-tracking'];
    declare formId?: MoreflowFormElement['formId'];
    declare locale?: MoreflowFormSettings['locale'];
    declare formality?: MoreflowFormSettings['formality'];
    declare theme?: MoreflowFormTheme | undefined;
    declare baseUrl?: string | undefined;
    declare privacyUrl?: string | undefined;
    declare defaultCountry?: CountryCode | undefined;
    declare initialValues?: MoreflowFormSettings['initialValues'];
    declare messages?: MoreflowFormSettings['messages'];
    declare definition?: MoreflowFormSettings['definition'];
    declare acquisitionTracking?: MoreflowFormSettings['acquisitionTracking'];
    declare fetchImpl?: MoreflowFormSettings['fetchImpl'];
    declare onReady?: MoreflowFormSettings['onReady'];
    declare onStep?: MoreflowFormSettings['onStep'];
    declare onSubmitted?: MoreflowFormSettings['onSubmitted'];
    declare onError?: MoreflowFormSettings['onError'];
    private handle: MoreflowFormWidgetHandle | undefined;
    private settings: MoreflowFormSettings = {};
    private scheduled = false;
    connectedCallback() {
      // Upgrade values assigned before customElements.define().
      for (const name of [...Object.keys(attributes), ...properties]) {
        if (Object.hasOwn(this, name)) {
          const value = Reflect.get(this, name);
          Reflect.deleteProperty(this, name);
          Reflect.set(this, name, value);
        }
      }
      this.schedule();
    }
    disconnectedCallback() {
      this.handle?.destroy();
      this.handle = undefined;
    }
    attributeChangedCallback(name: string, previous: string | null, value: string | null) {
      if (previous === value) return;
      if (name === 'acquisition-tracking')
        this.settings.acquisitionTracking = value === null ? undefined : value === '' || value === 'true';
      this.schedule();
    }
    private schedule() {
      if (!this.isConnected || this.scheduled) return;
      this.scheduled = true;
      queueMicrotask(() => {
        this.scheduled = false;
        if (!this.isConnected) return;
        const { formId, locale, formality, theme, baseUrl, privacyUrl, defaultCountry } = this;
        if (!formId) {
          this.handle?.destroy();
          this.handle = undefined;
          return;
        }
        const options = {
          ...this.settings,
          formId,
          locale,
          formality,
          theme,
          baseUrl,
          privacyUrl,
          defaultCountry,
        };
        if (this.handle) this.handle.update(options);
        else this.handle = mountMoreflowForm(this, options);
      });
    }
    static install() {
      for (const [name, attribute] of Object.entries(attributes)) {
        Object.defineProperty(this.prototype, name, {
          get(this: Form) {
            const raw = this.getAttribute(attribute)?.trim();
            return !raw || (allowed[name] && !allowed[name].includes(raw)) ? undefined : raw;
          },
          set(this: Form, value: string | undefined) {
            if (value == null) this.removeAttribute(attribute);
            else this.setAttribute(attribute, value);
          },
        });
      }
      for (const name of properties) {
        Object.defineProperty(this.prototype, name, {
          get(this: Form) {
            return this.settings[name];
          },
          set(this: Form, value: unknown) {
            Object.assign(this.settings, { [name]: value });
            this.schedule();
          },
        });
      }
    }
  }
  Form.install();
  customElements.define(tagName, Form);
  return Form;
}
