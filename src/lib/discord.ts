// Aide à vérifier les rôles Discord d'un membre côté serveur, via un bot.
// Nécessite un bot Discord ajouté au serveur de guilde avec l'intent
// "Server Members" activé, et le token placé dans DISCORD_BOT_TOKEN.

const DISCORD_API = "https://discord.com/api/v10";

export interface DiscordMember {
  roles: string[]; // IDs des rôles
  user: { id: string; username: string; avatar: string | null };
}

export async function fetchGuildMember(discordUserId: string): Promise<DiscordMember | null> {
  const guildId = process.env.DISCORD_GUILD_ID;
  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!guildId || !botToken) {
    throw new Error("DISCORD_GUILD_ID ou DISCORD_BOT_TOKEN manquant dans .env");
  }

  const res = await fetch(`${DISCORD_API}/guilds/${guildId}/members/${discordUserId}`, {
    headers: { Authorization: `Bot ${botToken}` },
    cache: "no-store"
  });

  if (res.status === 404) return null; // pas membre du serveur
  if (!res.ok) throw new Error(`Erreur API Discord: ${res.status}`);

  return res.json();
}

// Fait rejoindre le serveur de guilde à un utilisateur qui s'y connecte pour
// la première fois (scope OAuth `guilds.join` + bot avec la permission
// "Créer une invitation"). Best-effort : n'échoue jamais bruyamment, la
// connexion au site ne doit pas dépendre de cet ajout. Le membre ajouté n'a
// aucun rôle : il reste CANDIDAT jusqu'à ce qu'un Officier lui en donne un.
export async function addMemberToGuild(discordUserId: string, accessToken: string): Promise<boolean> {
  const guildId = process.env.DISCORD_GUILD_ID;
  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!guildId || !botToken) return false;

  try {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/members/${discordUserId}`, {
      method: "PUT",
      headers: { Authorization: `Bot ${botToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ access_token: accessToken })
    });
    // 201 = ajouté, 204 = déjà membre.
    if (res.status !== 201 && res.status !== 204) {
      console.error(`Impossible d'ajouter ${discordUserId} au Discord de guilde (${res.status})`);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Erreur ajout au Discord de guilde :", err);
    return false;
  }
}

// Résout les noms de rôles configurés (.env) en IDs de rôle Discord,
// puis vérifie si le membre les possède. Les IDs sont mis en cache mémoire
// (courte durée) pour éviter d'appeler l'API Discord à chaque requête.
let roleCache: { map: Record<string, string>; fetchedAt: number } | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function getRoleIdByName(name: string): Promise<string | null> {
  const guildId = process.env.DISCORD_GUILD_ID;
  const botToken = process.env.DISCORD_BOT_TOKEN;

  if (!roleCache || Date.now() - roleCache.fetchedAt > CACHE_TTL_MS) {
    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/roles`, {
      headers: { Authorization: `Bot ${botToken}` },
      cache: "no-store"
    });
    if (!res.ok) throw new Error(`Erreur API Discord (roles): ${res.status}`);
    const roles: { id: string; name: string }[] = await res.json();
    roleCache = {
      map: Object.fromEntries(roles.map((r) => [r.name, r.id])),
      fetchedAt: Date.now()
    };
  }
  return roleCache.map[name] ?? null;
}

export async function memberHasRole(member: DiscordMember, roleName: string): Promise<boolean> {
  const roleId = await getRoleIdByName(roleName);
  if (!roleId) return false;
  return member.roles.includes(roleId);
}

export interface DiscordRoleFlags {
  isOfficier: boolean;
  isMember: boolean;
  isApply: boolean;
  isSocial: boolean;
}

// Calcule les drapeaux de rôle Discord qui déterminent le rôle site (voir
// resolveDiscordSiteRole dans src/lib/roleSync.ts) : utilisé à la création
// de compte (src/lib/auth.ts) ET par le job quotidien de resynchronisation
// (POST /api/cron/sync-roles). Les Guild Master(s) ont aussi le rôle
// Discord Officier (pas de rôle Discord "Guild Leader" séparé) : un seul
// rôle Discord à vérifier pour OFFICIER. Le rôle Discord Apply est posé
// manuellement par un Officier (pas par le site, voir
// PATCH /api/applications/[id]) mais lu ici pour que le job quotidien
// confirme/maintienne le rang site APPLY tant qu'il est présent.
export async function fetchDiscordRoleFlags(member: DiscordMember | null): Promise<DiscordRoleFlags> {
  if (!member) return { isOfficier: false, isMember: false, isApply: false, isSocial: false };

  const [isOfficierRole, isMemberRole, isApplyRole, isSocialRole] = await Promise.all([
    memberHasRole(member, process.env.DISCORD_ROLE_OFFICIER || "Officier"),
    memberHasRole(member, process.env.DISCORD_ROLE_MEMBER || "Member"),
    memberHasRole(member, process.env.DISCORD_ROLE_APPLY || "Apply"),
    memberHasRole(member, process.env.DISCORD_ROLE_SOCIAL || "Social / Casual")
  ]);

  return {
    isOfficier: isOfficierRole,
    isMember: isMemberRole,
    isApply: isApplyRole,
    isSocial: isSocialRole
  };
}

// Envoie un message privé Discord via le bot (utilisé pour prévenir un
// candidat qu'un officier lui a répondu, voir POST
// /api/applications/[id]/comments). Limite Discord : un bot ne peut ouvrir
// un DM qu'avec un utilisateur qui partage un serveur avec lui — si le
// candidat n'a pas encore rejoint le Discord de guilde, ça échoue (403),
// on le journalise et on continue sans bloquer le reste (le message reste
// de toute façon visible sur /candidature).
// Découpe un texte en morceaux ≤ max caractères (coupe de préférence sur un
// saut de ligne, puis un espace) pour respecter les limites Discord sans
// jamais tronquer le contenu.
export function splitForDiscord(text: string, max: number): string[] {
  const chunks: string[] = [];
  let rest = text;
  while (rest.length > max) {
    let cut = rest.lastIndexOf("\n", max);
    if (cut < max / 2) cut = rest.lastIndexOf(" ", max);
    if (cut < max / 2) cut = max;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut).replace(/^[ \n]/, "");
  }
  if (rest.length > 0) chunks.push(rest);
  return chunks;
}

export async function sendDirectMessage(discordUserId: string, content: string): Promise<boolean> {
  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!botToken) return false;

  try {
    const channelRes = await fetch(`${DISCORD_API}/users/@me/channels`, {
      method: "POST",
      headers: { Authorization: `Bot ${botToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ recipient_id: discordUserId })
    });
    if (!channelRes.ok) {
      console.error(`Impossible d'ouvrir un DM Discord (${channelRes.status}) avec ${discordUserId}`);
      return false;
    }
    const channel = await channelRes.json();

    // Discord limite un message à 2000 caractères : on envoie en plusieurs
    // messages plutôt que d'échouer ou de tronquer.
    for (const part of splitForDiscord(content, 1900)) {
      const messageRes = await fetch(`${DISCORD_API}/channels/${channel.id}/messages`, {
        method: "POST",
        headers: { Authorization: `Bot ${botToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ content: part })
      });
      if (!messageRes.ok) {
        console.error(`Impossible d'envoyer le DM Discord (${messageRes.status}) à ${discordUserId}`);
        return false;
      }
    }
    return true;
  } catch (err) {
    console.error("Erreur DM Discord :", err);
    return false;
  }
}
