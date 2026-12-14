import type { ReactNode } from 'react';

export const metadata = { title: 'Knight Frank investment portal (sample data)', robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
