let load: () => Promise<void> = async () => undefined;

/** The script-tag widget downloads phone parsing only for a form that asks for a number; npm builds include it. */
export function setPhoneEngineLoader(loader: () => Promise<void>) {
  load = loader;
}
export function loadPhoneEngine() {
  return load();
}
