import { notFound } from "next/navigation";
import { loadDevPage } from "../../load";
import { DocView } from "@/components/docs/DocView";
import { DEV_PAGES } from "@/lib/docs";

export const dynamicParams = false;

export function generateStaticParams() {
  return DEV_PAGES.map(({ slug }) => ({ page: slug }));
}

export default async function DevDocPage({
  params,
}: {
  params: Promise<{ page: string }>;
}) {
  const { page } = await params;
  if (!DEV_PAGES.some((p) => p.slug === page)) notFound();
  return <DocView docs={{ en: loadDevPage(page) }} />;
}
