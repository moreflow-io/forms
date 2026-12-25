import {
  createExperimentRegistry,
  experimentFromResponse,
  type PageExperimentAssignment,
  pageVisitorKey,
  trackPageExposure,
} from '@moreflow/sdk-internal/page-experiments';

/**
 * The form experiment a hosted form render assigns the visitor to (docs/website-analytics.md §7.3).
 * The render response carries `experiment: { key, variant }`; the shared page-experiment helpers keep it
 * in memory for the page view, record the exposure through the served tracker, and merge it into the
 * submission's `experimentVariants`.
 */

export type PublicFormExperiment = PageExperimentAssignment;

export { mergeExperimentVariants, pageVisitorKey } from '@moreflow/sdk-internal/page-experiments';

const formExperiments = createExperimentRegistry();

export function rememberFormExperiment(formId: string, experiment: PublicFormExperiment | null | undefined): void {
  formExperiments.remember(formId, experiment);
}

export function formExperimentFor(formId: string): PublicFormExperiment | undefined {
  return formExperiments.get(formId);
}

/** Reads the render response's `experiment`; anything that is not `{ key, variant }` strings is no assignment. */
export const experimentFromRender: (body: unknown) => PublicFormExperiment | null = experimentFromResponse;

/** Records the form's exposure through the served tracker, once per page view. Never throws. */
export function trackExposure(experiment: PublicFormExperiment, formId = ''): void {
  trackPageExposure(`form:${formId}`, experiment);
}
