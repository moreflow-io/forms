import { type PublicFormComponent } from '../definition';
import type { FormSession } from '../session-types';
import type { Labels } from './i18n';
export interface RenderedField {
    element: HTMLElement;
    /** Shows or clears the field's validation message. */
    setIssue(message: string | undefined): void;
    focus(): void;
}
/** Renders one component, or undefined when it shows nothing (as on the hosted form). */
export declare function renderField(component: PublicFormComponent, session: FormSession, t: Labels, privacyUrl: string | undefined): RenderedField | HTMLElement | undefined;
/** The thank-you page's blocks, or the default confirmation when the form has none. */
export declare function renderThankYou(session: FormSession, t: Labels): HTMLElement;
