import type { Metadata } from "next";
import { CommunityFeed } from "@/components/community-feed";
export const metadata: Metadata = {
  title: "Community | Castaminofen",
  description:
    "Listen, share and discuss podcasts with the Castaminofen community.",
};
export default async function CommunityPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <CommunityFeed locale={locale === "fa" ? "fa" : "en"} />;
}
