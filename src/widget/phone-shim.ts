// Stands in for libphonenumber-js in the script-tag widget (see the package's build script). The real
// library is `dist/phone-browser.js`, which mount.ts awaits before it shows a form with a phone field.
import type * as Phone from 'libphonenumber-js';

function engine(): typeof Phone {
  const loaded: unknown = Reflect.get(globalThis, 'MoreflowFormsPhone');
  if (!loaded) throw new Error('The phone number script has not been loaded.');
  return loaded as typeof Phone;
}

export const parsePhoneNumberFromString = (...args: Parameters<typeof Phone.parsePhoneNumberFromString>) =>
  engine().parsePhoneNumberFromString(...args);
export const getCountryCallingCode = (...args: Parameters<typeof Phone.getCountryCallingCode>) =>
  engine().getCountryCallingCode(...args);
export function AsYouType(...args: ConstructorParameters<typeof Phone.AsYouType>) {
  return new (engine().AsYouType)(...args);
}
export function Metadata(...args: ConstructorParameters<typeof Phone.Metadata>) {
  return new (engine().Metadata)(...args);
}
