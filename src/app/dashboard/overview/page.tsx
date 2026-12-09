import { redirect } from "next/navigation";
export default function LegacyOverviewRoute() {
  redirect("/dashboard/projects");
}
