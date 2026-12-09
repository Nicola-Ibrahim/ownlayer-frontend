import { redirect } from "next/navigation";
export default function LegacyActivityRoute() {
  redirect("/dashboard/projects");
}
