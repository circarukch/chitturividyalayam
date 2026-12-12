import type { Metadata } from "next";
import { StaffDashboard } from "@/components/StaffDashboard";

export const metadata: Metadata = { title: "Principal dashboard" };

export default function PrincipalPage() {
  return <StaffDashboard role="principal" />;
}
