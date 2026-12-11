import Link from "next/link";
import { programSummary } from "@/lib/raidInstances";
import { parisHint } from "@/lib/raidTime";

export interface RaidData {
  id: string;
  name: string;
  date: string;
  endTime: string;
  status: "OUVERT" | "FERME" | "TERMINE" | "ANNULE";
  signupDeadline?: string | null;
  phases: { runs: { title: string }[] }[];
  _count?: { signups: number };
  // Le joueur connecté est inscrit à ce raid.
  isSignedUp?: boolean;
}

const STATUS_STYLE: Record<RaidData["status"], { label: string; bg: string; text: string }> = {
  OUVERT: { label: "Ouvert", bg: "bg-moss", text: "text-void" },
  FERME: { label: "Inscription terminée", bg: "bg-amber", text: "text-void" },
  TERMINE: { label: "Terminé", bg: "bg-bone/15", text: "text-bone/70" },
  ANNULE: { label: "Annulé", bg: "bg-garnet/30", text: "text-bone/70" }
};

// Compte à rebours affiché tant que le raid est ouvert aux inscriptions :
// jusqu'à signupDeadline si précisée, sinon jusqu'à la date du raid
// elle-même (les inscriptions restent ouvertes jusqu'au début du raid).
function timeUntilSignupsClose(target: Date): string {
  const diffMinutes = Math.floor((target.getTime() - Date.now()) / 60000);
  if (diffMinutes <= 0) return "Fin des inscriptions imminente";

  const days = Math.floor(diffMinutes / (60 * 24));
  const hours = Math.floor((diffMinutes % (60 * 24)) / 60);
  const minutes = diffMinutes % 60;

  if (days >= 1) return `Encore ${days} jour${days > 1 ? "s" : ""} avant la fin des inscriptions`;
  if (hours >= 1) return `Encore ${hours} heure${hours > 1 ? "s" : ""} avant la fin des inscriptions`;
  return `Encore ${minutes} minute${minutes > 1 ? "s" : ""} avant la fin des inscriptions`;
}

export default function RaidCard({ raid, href }: { raid: RaidData; href?: string }) {
  // "Inscrit" prime tant que le raid n'est ni terminé ni annulé, y compris
  // après la fermeture des inscriptions.
  const showSignedUp = raid.isSignedUp && (raid.status === "OUVERT" || raid.status === "FERME");
  const status = showSignedUp ? { label: "Inscrit", bg: "bg-azure", text: "text-void" } : STATUS_STYLE[raid.status];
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
  const signupsCloseLabel =
    raid.status === "OUVERT"
      ? timeUntilSignupsClose(raid.signupDeadline ? new Date(raid.signupDeadline) : date)
      : null;

  return (
    <Link href={href ?? `/raids/${raid.id}`} className="gilt-frame rounded-xs bg-char p-4 block hover:bg-char/70 transition-colors focus-ring">
      <div className="flex justify-between items-start mb-2">
        <span className="font-display text-sm text-bone">{raid.name}</span>
        <span className={`font-ui text-xs uppercase tracking-wide px-2 py-1 ${status.bg} ${status.text}`}>
          {status.label}
        </span>
      </div>
      <p className="font-ui text-xs text-bone/55 mb-1">{dateLabel}, {timeLabel}–{endTimeLabel} (heure locale)
        {parisLabel && <span className="text-amber"> · début {parisLabel}</span>}
      </p>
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
