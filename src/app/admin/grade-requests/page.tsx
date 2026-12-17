import type { Metadata } from "next";
import { GradeRequests } from "@/dashboards/GradeRequests";

export const metadata: Metadata = { title: "Grade requests" };

export default function Page({ searchParams }: PageProps<"/admin/grade-requests">) {
  return <GradeRequests mode="admin" searchParams={searchParams} />;
}
