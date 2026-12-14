import type { ReactNode } from 'react';
import '@/styles/design-c.css';
import { DesignRoot } from '@/features/shell/DesignRoot';

export default function Layout({ children }: { children: ReactNode }) {
  return <DesignRoot design="c">{children}</DesignRoot>;
}
