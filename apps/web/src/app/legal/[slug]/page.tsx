import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { LegalMarkdown } from "@/components/legal/legal-markdown";
import { LEGAL_PAGES, type LegalSlug } from "@/lib/legal";
import { LEGAL_CONTENT } from "@/lib/legal-content";

export function generateStaticParams() {
  return LEGAL_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = LEGAL_PAGES.find((p) => p.slug === slug);
  return page ? { title: page.title, description: page.summary } : {};
}

export default async function LegalDocumentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = LEGAL_PAGES.find((p) => p.slug === slug);
  if (!page) notFound();
  const source = LEGAL_CONTENT[slug as LegalSlug]();
  return (
    <LegalPage title={page.title} current={page.slug} showMeta={page.slug !== "delete-account"}>
      <LegalMarkdown source={source} />
    </LegalPage>
  );
}
