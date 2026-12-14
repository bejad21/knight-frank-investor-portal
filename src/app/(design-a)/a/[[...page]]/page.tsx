import { DesignPage, titleOf } from '@/features/routes/DesignPage';

type Props = { params: Promise<{ page?: string[] }> };

export async function generateMetadata({ params }: Props) {
  return { title: await titleOf('a', (await params).page) };
}

export default async function Page({ params }: Props) {
  return <DesignPage design="a" segments={(await params).page} />;
}
