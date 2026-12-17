import type { Metadata } from "next";
import { GradeRequests } from "@/dashboards/GradeRequests";

export const metadata: Metadata = { title: "Grade requests · Teacher" };

export default function Page({ searchParams }: PageProps<"/teacher/grade-requests">) {
  return <GradeRequests mode="teacher" searchParams={searchParams} />;
}
