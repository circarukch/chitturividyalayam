import type { Metadata } from "next";
import { GradeRequests } from "@/dashboards/GradeRequests";

export const metadata: Metadata = { title: "Grade requests · Principal" };

export default function Page({ searchParams }: PageProps<"/principal/grade-requests">) {
  return <GradeRequests mode="principal" searchParams={searchParams} />;
}
