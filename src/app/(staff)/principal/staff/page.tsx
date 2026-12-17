import type { Metadata } from "next";
import { Staff } from "@/dashboards/Staff";

export const metadata: Metadata = { title: "Staff & Roles · Principal" };

export default function Page({ searchParams }: PageProps<"/principal/staff">) {
  return <Staff mode="principal" searchParams={searchParams} />;
}
