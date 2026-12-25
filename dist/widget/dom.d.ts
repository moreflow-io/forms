export declare function node<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, ...children: (Node | string)[]): HTMLElementTagNameMap[K];
export declare function button(text: string, action: () => void, className?: string): HTMLButtonElement;
export declare function httpUrl(value: unknown): string | undefined;
export declare function link(href: string, label: string, className?: string): HTMLAnchorElement;
export declare function image(src: unknown, alt: unknown): HTMLImageElement | undefined;
