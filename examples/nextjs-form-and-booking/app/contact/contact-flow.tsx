'use client';

import { MoreflowForm } from '@moreflow/forms/react';

export function ContactFlow() {
  return (
    <MoreflowForm
      formId="00000000-0000-4000-8000-000000000001"
      privacyUrl="https://example.com/privacy"
      onSubmitted={() => window.location.assign('/book')}
    />
  );
}
