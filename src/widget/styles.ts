import type { PublicFormSettings } from '../definition';
import type { MoreflowFormTheme } from './types';

const dark =
  'color-scheme:dark;--bg:#17191e;--surface:#21242b;--text:#f4f5fa;--muted:#b5bbca;--border:#5b6375;--accent:#b4baff;--on-accent:#17191e;--danger:#ff9a94';

export const styles = `
:host{display:block}
:host([hidden]),[hidden]{display:none!important}
*{box-sizing:border-box}
.widget{color-scheme:light;--bg:#fff;--surface:#f6f7fb;--text:#171c2d;--muted:#596277;--border:#878fa1;--accent:#4641c9;--on-accent:#fff;--danger:#b3261e;--a:var(--mf-form-accent,var(--form-accent,var(--accent)));--on:var(--mf-form-accent-text,var(--form-on-accent,var(--on-accent)));--line:var(--mf-form-border,var(--border));--r:var(--mf-form-radius,var(--form-radius,10px));--err:var(--mf-form-danger,var(--danger));background:var(--mf-form-bg,transparent);color:var(--mf-form-text,var(--text));font-family:var(--mf-form-font,inherit);font-size:var(--form-size,16px);font-weight:400;line-height:1.5;text-align:start;overflow-wrap:anywhere}
.dark{${dark}}
@media(prefers-color-scheme:dark){.auto{${dark}}}
form,.stack{display:flex;flex-direction:column;gap:20px}
h2,h3,p{margin:0}
h2,h3{line-height:1.25}
h2{font-size:1.5em}h3{font-size:1.2em}
.muted,.step{color:var(--mf-form-muted,var(--muted))}
.step{font-size:.875em}
progress{width:100%;height:6px;accent-color:var(--a)}
fieldset{border:0;margin:0;padding:0;min-width:0}
.field{display:flex;flex-direction:column;gap:6px;min-width:0}
label,legend{font-weight:550;padding:0}
legend{margin-bottom:6px}
.req{color:var(--err)}
input,select,textarea,button,.primary{font:inherit;color:inherit;border:1px solid var(--line);border-radius:min(var(--r),24px);min-width:0;min-height:46px;padding:10px 14px}
input,select,textarea{width:100%;font-size:max(1em,16px);background:var(--mf-form-field-bg,var(--bg))}
textarea{min-height:120px;resize:vertical}
button,.primary{background:transparent;font-weight:600;cursor:pointer;border-radius:var(--r);text-align:center}
.primary{background:var(--a);color:var(--on);border-color:transparent;text-decoration:none;display:inline-block}
.wide{flex:1}.upper{text-transform:uppercase}.bold{font-weight:700}
button:disabled{opacity:.6;cursor:default}
:focus-visible{outline:3px solid var(--mf-form-text,var(--text));outline-offset:2px}
[tabindex="-1"]:focus{outline:0}
[aria-invalid=true]{border-color:var(--err)}
.choice,.check{display:flex;gap:10px;align-items:flex-start;font-weight:400;cursor:pointer}
.choice{border:1px solid var(--line);border-radius:min(var(--r),24px);padding:12px 14px;margin-top:8px;background:var(--mf-form-field-bg,var(--bg))}
.choice:has(:checked){border-color:var(--a);box-shadow:inset 0 0 0 1px var(--a)}
input[type=checkbox],input[type=radio]{width:18px;height:18px;min-height:0;flex:none;padding:0;margin:3px 0 0;accent-color:var(--a)}
.check span{white-space:pre-line}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr));gap:12px}
.grid label{font-weight:400;font-size:.925em}
.alert:empty{display:none}
.issue,.alert{color:var(--err);font-size:.925em}
.row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:flex-end}
hr{border:0;border-top:1px solid var(--line);margin:0;width:100%}
img{max-width:100%;height:auto;border-radius:min(var(--r),16px)}
a{color:inherit}
.pre{white-space:pre-line}
@media(prefers-reduced-motion:no-preference){button,.choice{transition:opacity .15s,border-color .15s}}
`;

const radii: Record<string, string> = { none: '0px', default: '10px', full: '32px' };
const sizes: Record<string, string> = { small: '14px', medium: '16px', large: '18px' };

/** Black or white, whichever reads better on the form's own `#rgb` or `#rrggbb` accent color. */
function textOn(color: string): string | undefined {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/iu.exec(color)?.[1];
  if (!hex) return undefined;
  const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex;
  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((at) => {
    const channel = Number.parseInt(full.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff';
}

/** Applies the look chosen in the form settings; the page's `--mf-form-*` properties win over it. */
export function applyFormStyle(
  container: HTMLElement,
  settings: PublicFormSettings | undefined,
  theme: MoreflowFormTheme | undefined
) {
  const stored = settings?.themeMode;
  const mode = theme ?? (stored === 'light' || stored === 'dark' ? stored : 'auto');
  container.className = `widget ${mode}`;
  const color = typeof settings?.primaryColor === 'string' ? settings.primaryColor.trim() : '';
  const onColor = textOn(color);
  const set = (name: string, value: string | undefined) => {
    if (value === undefined) container.style.removeProperty(name);
    else container.style.setProperty(name, value);
  };
  // Only a color whose contrast is known is applied, so the button text stays readable.
  set('--form-accent', onColor ? color : undefined);
  set('--form-on-accent', onColor);
  set('--form-radius', radii[String(settings?.borderRadius)]);
  set('--form-size', sizes[String(settings?.fontSize)]);
}
