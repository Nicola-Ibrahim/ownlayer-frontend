import { redirect } from "next/navigation";

export default function LegacyResourceDetailRoute() {
  redirect("/dashboard/projects");
}
