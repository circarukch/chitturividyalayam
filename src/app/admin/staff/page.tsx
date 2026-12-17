import type { Metadata } from "next";
import { Staff } from "@/dashboards/Staff";

export const metadata: Metadata = { title: "Staff & Roles" };

export default function Page({ searchParams }: PageProps<"/admin/staff">) {
  return <Staff mode="admin" searchParams={searchParams} />;
}
