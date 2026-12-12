import type { Metadata } from "next";
import { StaffDashboard } from "@/components/StaffDashboard";

export const metadata: Metadata = { title: "Teacher dashboard" };

export default function TeacherPage() {
  return <StaffDashboard role="teacher" />;
}
