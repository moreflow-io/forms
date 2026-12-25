import { type CSSProperties, createElement, type ReactElement, useEffect, useRef } from 'react';
import { type MoreflowFormWidgetHandle, type MoreflowFormWidgetOptions, mountMoreflowForm } from './widget';

export type MoreflowFormProps = MoreflowFormWidgetOptions & {
  className?: string | undefined;
  style?: CSSProperties | undefined;
};

const callbacks = new Set(['onReady', 'onStep', 'onSubmitted', 'onError', 'acquisitionTracking']);

/** `initialValues` and `messages` are often inline objects, so an equal copy does not reload the form. */
function same(a: unknown, b: unknown) {
  return a === b || (typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));
}

/** Embeds the ready-made form after hydration. Use `useMoreflowForm` to build your own interface. */
export function MoreflowForm({ className, style, ...options }: MoreflowFormProps): ReactElement {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<MoreflowFormWidgetHandle | null>(null);
  const latest = useRef(options);

  useEffect(() => {
    const previous = latest.current;
    latest.current = options;
    if (handle.current) {
      const keys = new Set([...Object.keys(previous), ...Object.keys(options)]);
      const patch = Object.fromEntries(
        [...keys].flatMap((key) => {
          const value: unknown = Reflect.get(options, key);
          return callbacks.has(key) || same(Reflect.get(previous, key), value) ? [] : [[key, value]];
        })
      );
      if (Object.keys(patch).length) handle.current.update(patch);
    } else if (host.current) {
      handle.current = mountMoreflowForm(host.current, {
        ...options,
        acquisitionTracking: () => {
          const setting = latest.current.acquisitionTracking;
          return typeof setting === 'function' ? setting() : setting === true;
        },
        onReady: (detail) => latest.current.onReady?.(detail),
        onStep: (detail) => latest.current.onStep?.(detail),
        onSubmitted: (detail) => latest.current.onSubmitted?.(detail),
        onError: (detail) => latest.current.onError?.(detail),
      });
    }
  });

  useEffect(
    () => () => {
      handle.current?.destroy();
      handle.current = null;
    },
    []
  );

  return createElement('div', { ref: host, className, style });
}
