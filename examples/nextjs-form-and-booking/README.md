# Contact form, then a booking calendar

Copy `app/contact` into a Next.js App Router project and install both packages:

```bash
npm install @moreflow/forms @moreflow/meetings
```

After the visitor sends the form, the page opens `/book`. Add that page:

```tsx
// app/book/page.tsx
import { MoreflowBooking } from '@moreflow/meetings/react';

export default function BookPage() {
  return <MoreflowBooking accountSlug="acme" meetingSlug="intro-call" />;
}
```

Replace the form id and the booking slugs with yours, and add your domain to the form's allowed websites in moreflow.
