/** The script-tag widget downloads phone parsing only for a form that asks for a number; npm builds include it. */
export declare function setPhoneEngineLoader(loader: () => Promise<void>): void;
export declare function loadPhoneEngine(): Promise<void>;
