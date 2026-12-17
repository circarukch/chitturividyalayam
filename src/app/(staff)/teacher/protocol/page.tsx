import type { Metadata } from "next";
import { Protocol } from "@/dashboards/Protocol";

export const metadata: Metadata = { title: "Tutor Protocol · Teacher" };

export default function Page({ searchParams }: PageProps<"/teacher/protocol">) {
  return <Protocol mode="teacher" searchParams={searchParams} />;
}
