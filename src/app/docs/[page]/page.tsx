import { notFound } from "next/navigation";
import { loadUserPage } from "../load";
import { DocView } from "@/components/docs/DocView";
import { USER_PAGES } from "@/lib/docs";

export const dynamicParams = false;

export function generateStaticParams() {
  return USER_PAGES.map((page) => ({ page }));
}

export default async function UserDocPage({
  params,
}: {
  params: Promise<{ page: string }>;
}) {
  const { page } = await params;
  if (!(USER_PAGES as readonly string[]).includes(page)) notFound();
  return <DocView docs={loadUserPage(page)} />;
}
