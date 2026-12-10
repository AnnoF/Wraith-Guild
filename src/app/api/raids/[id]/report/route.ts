import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canConfigureRaids } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { effectiveRaidStatus } from "@/lib/raidStatus";
import { parseLootExport, type PlayerLoot } from "@/lib/lootReport";
import { isWarcraftLogsUrl } from "@/lib/url";

// PATCH : bilan d'un raid terminé (Officier/Admin). Chaque champ est
// optionnel : absent = inchangé, null ou "" = effacé.
//   lootExport      : export RCLootCouncil brut, remplace le rapport existant
//   warcraftLogsUrl : lien du rapport Warcraft Logs
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!canConfigureRaids(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const raid = await prisma.raid.findUnique({ where: { id } });
  if (!raid) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  if (effectiveRaidStatus(raid) !== "TERMINE") {
    return NextResponse.json({ error: "Le raid n'est pas terminé" }, { status: 409 });
  }

  const body = await req.json().catch(() => null);
  const { lootExport, warcraftLogsUrl } = body ?? {};
  const data: Prisma.RaidUpdateInput = {};

  if (lootExport !== undefined) {
    if (!lootExport) {
      data.lootReport = Prisma.DbNull;
    } else {
      let report: PlayerLoot[];
      try {
        report = parseLootExport(String(lootExport));
      } catch (e) {
        return NextResponse.json({ error: (e as Error).message }, { status: 400 });
      }
      data.lootReport = report as unknown as Prisma.InputJsonValue;
    }
  }

  if (warcraftLogsUrl !== undefined) {
    const url = String(warcraftLogsUrl ?? "").trim();
    if (url && !isWarcraftLogsUrl(url)) {
      return NextResponse.json(
        { error: "Lien invalide : collez une adresse https://…warcraftlogs.com" },
        { status: 400 }
      );
    }
    data.warcraftLogsUrl = url || null;
  }

  await prisma.raid.update({ where: { id }, data });
  return NextResponse.json({ ok: true });
}
