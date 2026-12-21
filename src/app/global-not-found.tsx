import type { Metadata } from 'next';
import { NotFound } from '@/features/shell/NotFound';

export const metadata: Metadata = { title: 'Page not found | Knight Frank investment portal (sample data)', robots: { index: false, follow: false } };

export default function GlobalNotFound() {
  return (
    <html lang="en-GB">
      <body style={{ margin: 0 }}>
        <NotFound />
      </body>
    </html>
  );
}
