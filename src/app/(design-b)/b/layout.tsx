import type { ReactNode } from 'react';
import '@/styles/design-b.css';
import { DesignRoot } from '@/features/shell/DesignRoot';

export default function Layout({ children }: { children: ReactNode }) {
  return <DesignRoot design="b">{children}</DesignRoot>;
}
