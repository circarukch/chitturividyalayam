import type { Metadata } from "next";
import { Usage } from "@/dashboards/Usage";

export const metadata: Metadata = { title: "Usage & costs" };

export default function Page({ searchParams }: PageProps<"/admin/usage">) {
  return <Usage mode="admin" searchParams={searchParams} />;
}
