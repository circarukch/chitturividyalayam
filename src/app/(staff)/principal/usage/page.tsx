import type { Metadata } from "next";
import { Usage } from "@/dashboards/Usage";

export const metadata: Metadata = { title: "Usage & costs · Principal" };

export default function Page({ searchParams }: PageProps<"/principal/usage">) {
  return <Usage mode="principal" searchParams={searchParams} />;
}
