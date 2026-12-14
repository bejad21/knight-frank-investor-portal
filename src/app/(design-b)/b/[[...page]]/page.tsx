import { DesignPage, titleOf } from '@/features/routes/DesignPage';

type Props = { params: Promise<{ page?: string[] }> };

export async function generateMetadata({ params }: Props) {
  return { title: await titleOf('b', (await params).page) };
}

export default async function Page({ params }: Props) {
  return <DesignPage design="b" segments={(await params).page} />;
}
