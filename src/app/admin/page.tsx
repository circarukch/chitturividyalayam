import type { Metadata } from "next";
import { StudentSignups } from "@/dashboards/StudentSignups";

export const metadata: Metadata = { title: "Admin" };

export default function Page({ searchParams }: PageProps<"/admin">) {
  return <StudentSignups mode="admin" searchParams={searchParams} />;
}
