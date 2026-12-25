import { networkErrorInit } from '@moreflow/sdk-internal/errors';
import { MoreflowFormError } from './error';
import { defineMoreflowFormElement } from './widget';
import { setPhoneEngineLoader } from './widget/phone-engine';

export { defineMoreflowFormElement, mountMoreflowForm } from './widget';

const scriptUrl =
  typeof document === 'undefined' ? '' : ((document.currentScript as HTMLScriptElement | null)?.src ?? '');
const phoneUrl = new URL('phone.js', scriptUrl || 'https://api.moreflow.io/public/sdk/forms/widget.js').href;
let phoneEngine: Promise<void> | undefined;

setPhoneEngineLoader(() => {
  phoneEngine ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = phoneUrl;
    script.async = true;
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener(
      'error',
      () => {
        script.remove();
        phoneEngine = undefined;
        reject(new MoreflowFormError(networkErrorInit('The phone number script could not be loaded.', undefined)));
      },
      { once: true }
    );
    document.head.append(script);
  });
  return phoneEngine;
});

defineMoreflowFormElement();
