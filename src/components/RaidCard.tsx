import Link from "next/link";
import { programSummary } from "@/lib/raidInstances";
import { parisHint, timeRemaining } from "@/lib/raidTime";
import { raidSessions, sessionLabel, type RaidSession } from "@/lib/raidSessions";

export interface RaidData {
  id: string;
  name: string;
  date: string;
  endTime: string;
  sessions?: RaidSession[] | null;
  status: "OUVERT" | "FERME" | "TERMINE" | "ANNULE";
  signupDeadline?: string | null;
  // Composition publiée par les officiers (renvoyé par GET /api/raids).
  compositionPublished?: boolean;
  phases: { runs: { title: string }[] }[];
  _count?: { signups: number };
  // Statut de l'inscription du joueur connecté, null s'il n'en a pas.
  mySignupStatus?: "INSCRIT" | "RESERVE" | "ABSENT" | "DESISTE" | null;
  // Un de ses personnages figure dans la composition publiée.
  myPlaced?: boolean;
}

const STATUS_STYLE: Record<RaidData["status"], { label: string; bg: string; text: string }> = {
  OUVERT: { label: "Ouvert", bg: "bg-moss", text: "text-void" },
  FERME: { label: "Inscription terminée", bg: "bg-amber", text: "text-void" },
  TERMINE: { label: "Terminé", bg: "bg-bone/15", text: "text-bone/70" },
  ANNULE: { label: "Annulé", bg: "bg-garnet/30", text: "text-bone/70" }
};

// Badges personnels, qui remplacent celui du raid pour le joueur concerné.
const MY_STATUS_STYLE: Partial<Record<NonNullable<RaidData["mySignupStatus"]>, { label: string; bg: string; text: string }>> = {
  INSCRIT: { label: "Inscrit", bg: "bg-azure", text: "text-void" },
  ABSENT: { label: "Absent", bg: "bg-garnet", text: "text-bone" }
};

// Date limite et temps restant, tant que le raid est ouvert aux
// inscriptions : signupDeadline si précisée, sinon la date du raid
// elle-même (les inscriptions restent ouvertes jusqu'au début du raid).
function signupsCloseText(target: Date): string {
  const remaining = timeRemaining(target);
  if (!remaining) return "Fin des inscriptions imminente";

  const when = target.toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return `Inscriptions avant le ${when} (dans ${remaining})`;
}

export default function RaidCard({ raid, href }: { raid: RaidData; href?: string }) {
  // "Inscrit"/"Absent" priment tant que le raid n'est ni terminé ni annulé,
  // y compris après la fermeture des inscriptions.
  const isActive = raid.status === "OUVERT" || raid.status === "FERME";
  // Composition publiée : "Retenu" / "Non retenu" pour qui s'était inscrit
  // (sauf "Absent", qui reste affiché tel quel).
  const verdict =
    isActive && raid.compositionPublished && raid.mySignupStatus && raid.mySignupStatus !== "ABSENT"
      ? raid.myPlaced
        ? { label: "Retenu", bg: "bg-azure", text: "text-void" }
        : { label: "Non retenu", bg: "bg-garnet", text: "text-bone" }
      : undefined;
  const myStatus = verdict ?? (isActive && raid.mySignupStatus ? MY_STATUS_STYLE[raid.mySignupStatus] : undefined);
  const status = myStatus ?? STATUS_STYLE[raid.status];
  const date = new Date(raid.date);
  const endTime = new Date(raid.endTime);
  const dateLabel = date.toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "long"
  });
  const timeLabel = date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const endTimeLabel = endTime.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const parisLabel = parisHint(date);
  const sessions = raidSessions(raid);
  const signupsCloseLabel =
    raid.status === "OUVERT"
      ? signupsCloseText(raid.signupDeadline ? new Date(raid.signupDeadline) : date)
      : null;

  return (
    <Link href={href ?? `/raids/${raid.id}`} className="gilt-frame rounded-xs bg-char p-4 block hover:bg-char/70 transition-colors focus-ring">
      <div className="flex justify-between items-start mb-2">
        <span className="font-display text-sm text-bone">{raid.name}</span>
        <span className={`font-ui text-xs uppercase tracking-wide px-2 py-1 ${status.bg} ${status.text}`}>
          {status.label}
        </span>
      </div>
      {sessions.length > 1 ? (
        <div className="font-ui text-xs text-bone/55 mb-1">
          <p className="text-amber">En {sessions.length} soirées (heure locale)</p>
          {sessions.map((s) => {
            const paris = parisHint(s.start);
            return (
              <p key={s.start}>
                {sessionLabel(s)}
                {paris && <span className="text-amber"> · début {paris}</span>}
              </p>
            );
          })}
        </div>
      ) : (
        <p className="font-ui text-xs text-bone/55 mb-1">{dateLabel}, {timeLabel}–{endTimeLabel} (heure locale)
          {parisLabel && <span className="text-amber"> · début {parisLabel}</span>}
        </p>
      )}
      <p className="font-ui text-xs text-bone/50 mb-1">{programSummary(raid.phases)}</p>
      <p className="font-ui text-xs text-bone/55">
        {raid._count?.signups ?? 0} inscrit{(raid._count?.signups ?? 0) > 1 ? "s" : ""}
      </p>
      {signupsCloseLabel && (
        <p className="font-ui text-xs text-amber mt-1">{signupsCloseLabel}</p>
      )}
    </Link>
  );
}
