import type { Metadata } from "next";
import { TeacherStudioClient } from "@/components/assignments/TeacherStudioClient";

export const metadata: Metadata = {
  title: "Teacher Studio & Shareable Assignments",
  description:
    "Author custom Computer Science simulation activities with locked inputs and shareable zero-login student links.",
};

export default function AssignmentsPage() {
  return <TeacherStudioClient />;
}
