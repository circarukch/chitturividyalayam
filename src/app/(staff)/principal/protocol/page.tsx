import type { Metadata } from "next";
import { Protocol } from "@/dashboards/Protocol";

export const metadata: Metadata = { title: "Tutor Protocol · Principal" };

export default function Page({ searchParams }: PageProps<"/principal/protocol">) {
  return <Protocol mode="principal" searchParams={searchParams} />;
}
