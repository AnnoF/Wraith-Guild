import { prisma } from "./prisma";
import { raidSessions } from "./raidSessions";

// Mode vacances : inscrit automatiquement en ABSENT les personnes dont la
// période de vacances couvre un raid. Deux déclencheurs : la création
// d'un raid (voir autoAbsentForVacationingUsers, POST /api/raids) et la
// définition/modification de ses propres dates de vacances (voir
// autoAbsentForUserVacation, PATCH /api/me). Ponctuel : ne réenforce pas
// en continu, la personne peut toujours changer son statut manuellement
// après coup.

// `raidDates` : le début de chaque soirée (une seule, sauf raid séparé). Être
// en vacances pour l'une d'elles suffit.
export async function autoAbsentForVacationingUsers(raidId: string, raidDates: Date[]) {
  const vacationingUsers = await prisma.user.findMany({
    where: { OR: raidDates.map((date) => ({ vacationStart: { lte: date }, vacationEnd: { gte: date } })) },
    select: { id: true }
  });
  if (vacationingUsers.length === 0) return;

  await prisma.$transaction(async (tx) => {
    for (const u of vacationingUsers) {
      const signup = await tx.raidSignup.upsert({
        where: { raidId_userId: { raidId, userId: u.id } },
        update: { status: "ABSENT" },
        create: { raidId, userId: u.id, status: "ABSENT" }
      });
      await tx.raidPlacement.deleteMany({ where: { signupId: signup.id } });
    }
  });
}

export async function autoAbsentForUserVacation(userId: string, start: Date, end: Date) {
  const now = new Date();
  const effectiveStart = start > now ? start : now;
  if (effectiveStart > end) return;

  const candidates = await prisma.raid.findMany({
    where: { date: { lte: end }, endTime: { gte: effectiveStart }, status: { not: "ANNULE" } },
    select: { id: true, date: true, endTime: true, sessions: true }
  });
  const raids = candidates.filter((r) =>
    raidSessions(r).some((s) => new Date(s.start) >= effectiveStart && new Date(s.start) <= end)
  );
  if (raids.length === 0) return;

  await prisma.$transaction(async (tx) => {
    for (const r of raids) {
      const signup = await tx.raidSignup.upsert({
        where: { raidId_userId: { raidId: r.id, userId } },
        update: { status: "ABSENT" },
        create: { raidId: r.id, userId, status: "ABSENT" }
      });
      await tx.raidPlacement.deleteMany({ where: { signupId: signup.id } });
    }
  });
}
