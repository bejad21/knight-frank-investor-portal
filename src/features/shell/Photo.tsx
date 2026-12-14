'use client';

import type { ImgHTMLAttributes } from 'react';
import { uploads } from '@/lib/admin';
import { usePortal } from './portal';

/** A sample photograph by its id, served as webp in a thumbnail and a large size. */
export function photoSrc(id: string, big = false): string {
  return uploads[id] || `/assets/${big ? 'img' : 'thumb'}/${id}.webp`;
}

export function Photo({ id, alt = '', big = false, ...rest }: { id: string; alt?: string; big?: boolean } & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'>) {
  const { design } = usePortal();
  return <img src={photoSrc(id, big)} alt={alt} loading={big ? undefined : 'lazy'} {...rest} />;
}
