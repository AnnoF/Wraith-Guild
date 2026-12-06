// Alerte Discord quand un Officier ferme les inscriptions d'un raid (la
// composition est considérée figée à ce moment). Envoyée via un webhook
// de canal dédié (DISCORD_RAID_WEBHOOK_URL) avec un ping @everyone.
// N'échoue jamais bruyamment : une panne ne doit pas empêcher le
// changement de statut d'être enregistré.

function raidUrl(id: string) {
  const base = process.env.NEXTAUTH_URL || "";
  return `${base}/raids/${id}`;
}

function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris"
  });
}

// Annonce de création de raid dans le salon Discord « Annonces Raids »
// (catégorie Guilde - Orga). Webhook dédié DISCORD_RAID_ANNOUNCE_WEBHOOK_URL,
// à défaut le même salon que l'alerte de verrouillage
// (DISCORD_RAID_WEBHOOK_URL). Sans @everyone : simple annonce.
export async function notifyRaidCreated(raid: {
  id: string;
  name: string;
  date: Date | string;
  endTime: Date | string;
  signupDeadline?: Date | string | null;
  notes?: string | null;
  instances?: string[];
}) {
  const url = process.env.DISCORD_RAID_ANNOUNCE_WEBHOOK_URL || process.env.DISCORD_RAID_WEBHOOK_URL;
  if (!url) return;

  const lines = [`⚔️ **Nouveau raid : ${raid.name}**`, `📅 ${formatDate(raid.date)}`];
  if (raid.instances?.length) lines.push(`🏰 ${raid.instances.join(" · ")}`);
  if (raid.signupDeadline) lines.push(`⏳ Inscriptions jusqu'au ${formatDate(raid.signupDeadline)}`);
  if (raid.notes) lines.push(`📝 ${raid.notes}`);
  lines.push(`Inscrivez-vous et choisissez votre personnage : ${raidUrl(raid.id)}`);

  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: lines.join("\n"),
        // Aucune mention interprétée (les notes sont saisies par un Officier).
        allowed_mentions: { parse: [] }
      })
    });
  } catch (err) {
    console.error("Erreur webhook Discord (création raid) :", err);
  }
}

export async function notifyRaidLocked(raid: { id: string; name: string; date: Date | string }) {
  const url = process.env.DISCORD_RAID_WEBHOOK_URL;
  if (!url) return;

  const dateLabel = new Date(raid.date).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris"
  });

  const content = `🔒 @everyone — Les inscriptions pour **${raid.name}** (${dateLabel}) sont closes, la composition est prête.\n${raidUrl(raid.id)}`;

  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content,
        // Liste blanche explicite : seul @everyone peut être pingé, rien
        // d'autre n'est interprété dans le message.
        allowed_mentions: { parse: ["everyone"] }
      })
    });
  } catch (err) {
    console.error("Erreur webhook Discord (verrouillage raid) :", err);
  }
}
