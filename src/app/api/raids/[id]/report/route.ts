import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canConfigureRaids } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { effectiveRaidStatus } from "@/lib/raidStatus";
import { mergeLootReports, parseLootExport, type PlayerLoot } from "@/lib/lootReport";
import { isWarcraftLogsUrl } from "@/lib/url";

// PATCH : bilan d'un raid terminé (Officier/Admin). Chaque champ est
// optionnel : absent = inchangé, null ou "" = effacé.
//   runId           : instance (RaidRun) de la soirée concernée, obligatoire
//   lootExport      : export RCLootCouncil brut, remplace le rapport existant
//   append          : true = lootExport complète le rapport existant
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
  const { runId, lootExport, warcraftLogsUrl, append } = body ?? {};
  if (typeof runId !== "string") {
    return NextResponse.json({ error: "Instance manquante" }, { status: 400 });
  }
  const run = await prisma.raidRun.findFirst({ where: { id: runId, phase: { raidId: id } } });
  if (!run) return NextResponse.json({ error: "Instance introuvable" }, { status: 404 });
  const data: Prisma.RaidRunUpdateInput = {};

  // Objets à ajouter au rapport existant, fusionnés une fois celui-ci connu.
  let added: PlayerLoot[] | null = null;
  let existing = run.lootReport as unknown as PlayerLoot[] | null;

  if (lootExport !== undefined) {
    if (!lootExport && append !== true) {
      data.lootReport = Prisma.DbNull;
    } else {
      let report: PlayerLoot[];
      try {
        report = parseLootExport(String(lootExport));
      } catch (e) {
        return NextResponse.json({ error: (e as Error).message }, { status: 400 });
      }
      if (append === true) added = report;
      else data.lootReport = report as unknown as Prisma.InputJsonValue;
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

  // Le bilan unique d'origine (avant un bilan par instance) est affiché sur la
  // première instance : on le fixe sur celle-ci avant de l'effacer, pour qu'il
  // ne soit ni perdu ni dupliqué quand on édite une autre instance.
  const legacy = raid.lootReport !== null || raid.warcraftLogsUrl !== null;
  const ops = [];
  if (legacy) {
    const first = await prisma.raidRun.findFirst({
      where: { phase: { raidId: id } },
      orderBy: [{ phase: { order: "asc" } }, { order: "asc" }]
    });
    if (first && first.lootReport === null && first.warcraftLogsUrl === null) {
      const legacyData: Prisma.RaidRunUpdateInput = {
        lootReport: raid.lootReport === null ? Prisma.DbNull : (raid.lootReport as Prisma.InputJsonValue),
        warcraftLogsUrl: raid.warcraftLogsUrl
      };
      if (first.id === runId) {
        // La modification en cours prime sur les champs repris de l'ancien bilan.
        Object.assign(data, { ...legacyData, ...data });
        existing = raid.lootReport as unknown as PlayerLoot[] | null;
      } else {
        ops.push(prisma.raidRun.update({ where: { id: first.id }, data: legacyData }));
      }
    }
    ops.push(prisma.raid.update({ where: { id }, data: { lootReport: Prisma.DbNull, warcraftLogsUrl: null } }));
  }
  if (added) data.lootReport = mergeLootReports(existing, added) as unknown as Prisma.InputJsonValue;
  await prisma.$transaction([prisma.raidRun.update({ where: { id: runId }, data }), ...ops]);
  return NextResponse.json({ ok: true });
}
