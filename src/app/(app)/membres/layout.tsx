import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions, canConfigureRaids } from "@/lib/auth";

// Annuaire et fiches membres : réservés aux Officiers/Administrateurs.
export default async function MembresLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session || !canConfigureRaids(session.user.siteRole)) redirect("/dashboard");
  return <>{children}</>;
}
