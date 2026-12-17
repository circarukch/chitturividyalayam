import type { Metadata } from "next";
import { SubjectChapters } from "@/dashboards/SubjectChapters";

export const metadata: Metadata = { title: "Chapters & files · Principal" };

export default function Page({ params, searchParams }: PageProps<"/principal/curriculum/[subjectId]">) {
  return <SubjectChapters mode="principal" params={params} searchParams={searchParams} />;
}
