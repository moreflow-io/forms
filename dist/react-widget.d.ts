import { type CSSProperties, type ReactElement } from 'react';
import { type MoreflowFormWidgetOptions } from './widget';
export type MoreflowFormProps = MoreflowFormWidgetOptions & {
    className?: string | undefined;
    style?: CSSProperties | undefined;
};
/** Embeds the ready-made form after hydration. Use `useMoreflowForm` to build your own interface. */
export declare function MoreflowForm({ className, style, ...options }: MoreflowFormProps): ReactElement;
