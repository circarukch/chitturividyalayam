import type { Metadata } from "next";
import { Usage } from "@/dashboards/Usage";

export const metadata: Metadata = { title: "Usage & costs · Teacher" };

export default function Page({ searchParams }: PageProps<"/teacher/usage">) {
  return <Usage mode="teacher" searchParams={searchParams} />;
}
