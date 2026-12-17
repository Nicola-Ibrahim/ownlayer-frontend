import { InfrastructureServerDetails } from "../_components/infrastructure-server-details";

export default async function InfrastructureServerPage({
  params,
}: {
  params: Promise<{ serverId: string }>;
}) {
  const { serverId } = await params;
  return <InfrastructureServerDetails serverId={serverId} />;
}
