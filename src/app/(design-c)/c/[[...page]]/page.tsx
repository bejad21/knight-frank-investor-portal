import { DesignPage, titleOf } from '@/features/routes/DesignPage';

type Props = { params: Promise<{ page?: string[] }> };

export async function generateMetadata({ params }: Props) {
  return { title: await titleOf('c', (await params).page) };
}

export default async function Page({ params }: Props) {
  return <DesignPage design="c" segments={(await params).page} />;
}
