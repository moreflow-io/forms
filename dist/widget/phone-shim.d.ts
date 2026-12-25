import type * as Phone from 'libphonenumber-js';
export declare const parsePhoneNumberFromString: (...args: Parameters<typeof Phone.parsePhoneNumberFromString>) => Phone.PhoneNumber | undefined;
export declare const getCountryCallingCode: (...args: Parameters<typeof Phone.getCountryCallingCode>) => string;
export declare function AsYouType(...args: ConstructorParameters<typeof Phone.AsYouType>): Phone.AsYouType;
export declare function Metadata(...args: ConstructorParameters<typeof Phone.Metadata>): Phone.Metadata;
