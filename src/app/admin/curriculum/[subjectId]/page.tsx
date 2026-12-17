import type { Metadata } from "next";
import { SubjectChapters } from "@/dashboards/SubjectChapters";

export const metadata: Metadata = { title: "Chapters & files" };

export default function Page({ params, searchParams }: PageProps<"/admin/curriculum/[subjectId]">) {
  return <SubjectChapters mode="admin" params={params} searchParams={searchParams} />;
}
