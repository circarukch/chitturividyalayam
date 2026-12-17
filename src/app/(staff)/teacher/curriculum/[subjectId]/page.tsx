import type { Metadata } from "next";
import { SubjectChapters } from "@/dashboards/SubjectChapters";

export const metadata: Metadata = { title: "Chapters & files · Teacher" };

export default function Page({ params, searchParams }: PageProps<"/teacher/curriculum/[subjectId]">) {
  return <SubjectChapters mode="teacher" params={params} searchParams={searchParams} />;
}
