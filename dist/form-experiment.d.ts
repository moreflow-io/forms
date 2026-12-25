import { type PageExperimentAssignment } from './_internal/page-experiments.js';
/**
 * The form experiment a hosted form render assigns the visitor to (docs/website-analytics.md §7.3).
 * The render response carries `experiment: { key, variant }`; the shared page-experiment helpers keep it
 * in memory for the page view, record the exposure through the served tracker, and merge it into the
 * submission's `experimentVariants`.
 */
export type PublicFormExperiment = PageExperimentAssignment;
export { mergeExperimentVariants, pageVisitorKey } from './_internal/page-experiments.js';
export declare function rememberFormExperiment(formId: string, experiment: PublicFormExperiment | null | undefined): void;
export declare function formExperimentFor(formId: string): PublicFormExperiment | undefined;
/** Reads the render response's `experiment`; anything that is not `{ key, variant }` strings is no assignment. */
export declare const experimentFromRender: (body: unknown) => PublicFormExperiment | null;
/** Records the form's exposure through the served tracker, once per page view. Never throws. */
export declare function trackExposure(experiment: PublicFormExperiment, formId?: string): void;
