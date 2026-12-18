import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import Navbar from "@/components/Navbar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/");
  // Un compte CANDIDAT (connecté mais sans rôle Member/Officers sur le
  // Discord de guilde) reste cantonné à son espace de candidature.
  if (session.user.banned) redirect("/");
  if (session.user.siteRole === "CANDIDAT") redirect("/candidature");

  return (
    <div className="min-h-screen">
      <Navbar
        role={session.user.siteRole}
        discordTag={session.user.name ?? "Membre"}
        isRealAdmin={session.user.isRealAdmin === true}
      />
      <main className="max-w-5xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
