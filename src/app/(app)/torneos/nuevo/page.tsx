import { NewTournamentForm } from "@/components/NewTournamentForm";
import { requireCreator } from "@/lib/auth";

export const metadata = { title: "Nuevo torneo" };

export default async function NewTournamentPage() {
  const user = await requireCreator();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  return (
    <>
      <h1 className="mb-8 text-3xl font-bold tracking-tight" style={{ fontStretch: "85%" }}>
        Nuevo torneo
      </h1>
      <NewTournamentForm today={today} canJoin={!!user.playerId} />
    </>
  );
}
