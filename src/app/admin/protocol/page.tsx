import type { Metadata } from "next";
import { Protocol } from "@/dashboards/Protocol";

export const metadata: Metadata = { title: "Tutor Protocol" };

export default function Page({ searchParams }: PageProps<"/admin/protocol">) {
  return <Protocol mode="admin" searchParams={searchParams} />;
}
