import { redirect } from "next/navigation";
export default function LegacyProjectSettingsRoute() {
  redirect("/dashboard/projects");
}
