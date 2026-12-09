import { redirect } from "next/navigation";
export default function LegacyResourcesRoute() {
  redirect("/dashboard/projects");
}
