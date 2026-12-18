import type { NextAuthOptions } from "next-auth";
import DiscordProvider from "next-auth/providers/discord";
import { prisma } from "./prisma";
import { fetchGuildMember, fetchDiscordRoleFlags, addMemberToGuild } from "./discord";
import { resolveDiscordSiteRole } from "./roleSync";
import type { SiteRole } from "@/generated/prisma/client";

export const VIEW_AS_MEMBER_COOKIE = "view-as-member";

async function isViewAsMember(): Promise<boolean> {
  try {
    const { cookies } = await import("next/headers");
    return (await cookies()).get(VIEW_AS_MEMBER_COOKIE)?.value === "1";
  } catch {
    // Hors contexte de requête : pas de vue membre.
    return false;
  }
}

export const authOptions: NextAuthOptions = {
  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID!,
      clientSecret: process.env.DISCORD_CLIENT_SECRET!,
      // Discord renvoie désormais `iss` au retour OAuth (RFC 9207) ; sans issuer
      // déclaré, NextAuth v4 rejette la connexion ("issuer must be configured").
      issuer: "https://discord.com",
      // `guilds.join` permet au bot d'ajouter un visiteur au Discord de guilde
      // à sa connexion (voir addMemberToGuild).
      authorization: { params: { scope: "identify email guilds.join" } }
    })
  ],
  session: { strategy: "jwt" },
  pages: {
    signIn: "/",
    error: "/" // les erreurs (ex: pas le bon rôle Discord) renvoient vers l'accueil avec ?error=
  },
  callbacks: {
    // Autorise la connexion de tout compte Discord : les membres de guilde
    // (rôle Discord Officier/Member/Social) obtiennent le rôle
    // site correspondant (voir resolveDiscordSiteRole), tous les autres
    // deviennent CANDIDAT (cantonné à /candidature par le garde-fou de
    // src/app/(app)/layout.tsx). Seule une vraie erreur d'appel à l'API
    // Discord bloque encore la connexion.
    async signIn({ user, account }) {
      if (!account?.providerAccountId) return false;

      let member;
      try {
        member = await fetchGuildMember(account.providerAccountId);
      } catch (err) {
        console.error("Erreur de vérification Discord :", err);
        return false;
      }

      // Visiteur pas encore sur le Discord de guilde : on l'y ajoute (sauf
      // s'il est banni du site, vérifié juste après).
      if (!member && account.access_token) {
        const banned = await prisma.user.findUnique({
          where: { discordId: account.providerAccountId },
          select: { isBanned: true }
        });
        if (!banned?.isBanned) {
          await addMemberToGuild(account.providerAccountId, account.access_token);
        }
      }

      const flags = await fetchDiscordRoleFlags(member);
      const defaultRole: SiteRole = resolveDiscordSiteRole(flags);

      // Crée ou met à jour l'utilisateur en base.
      // Le rôle "site" par défaut suit le rôle Discord le plus élevé détecté,
      // mais reste ensuite géré manuellement par un Administrateur (cf. /admin)
      // OU par le job quotidien de resynchronisation (voir
      // POST /api/cron/sync-roles) : un Officier rétrogradé sur Discord ne
      // perd pas ses droits au moindre décalage ponctuel de synchronisation,
      // et un CANDIDAT accepté n'est promu Member que manuellement une fois
      // invité sur le Discord (ou automatiquement au prochain passage du job
      // quotidien, une fois le rôle Discord attribué). Le rôle APPLY n'est
      // jamais posé ici : uniquement via PATCH /api/applications/[id].
      const existing = await prisma.user.findUnique({
        where: { discordId: account.providerAccountId }
      });
      // Compte banni par un Administrateur : connexion refusée.
      if (existing?.isBanned) return "/?error=banned";

      await prisma.user.upsert({
        where: { discordId: account.providerAccountId },
        update: {
          discordTag: user.name ?? "Inconnu",
          avatarUrl: user.image ?? null
        },
        create: {
          discordId: account.providerAccountId,
          discordTag: user.name ?? "Inconnu",
          avatarUrl: user.image ?? null,
          siteRole: existing ? existing.siteRole : defaultRole
        }
      });

      return true;
    },

    async jwt({ token, account }) {
      if (account?.providerAccountId) {
        const dbUser = await prisma.user.findUnique({
          where: { discordId: account.providerAccountId }
        });
        if (dbUser) {
          token.userId = dbUser.id;
          token.siteRole = dbUser.siteRole;
        }
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user && token.userId) {
        session.user.id = token.userId as string;
        // Relu à chaque fois (pas seulement au login) pour refléter sans délai
        // un changement de rôle par un Administrateur ou de nom d'affichage.
        const dbUser = await prisma.user.findUnique({ where: { id: token.userId as string } });
        if (dbUser) {
          // Un banni encore connecté perd immédiatement ses droits : toutes
          // les routes se fient à siteRole, CANDIDAT est le plus restrictif.
          session.user.banned = dbUser.isBanned;
          session.user.siteRole = dbUser.isBanned ? "CANDIDAT" : dbUser.siteRole;
          // Vue membre (tests) : réservée aux vrais Administrateurs. Le cookie
          // est ignoré pour tout autre compte, donc impossible à détourner.
          if (!dbUser.isBanned && dbUser.siteRole === "ADMINISTRATEUR") {
            session.user.isRealAdmin = true;
            if (await isViewAsMember()) session.user.siteRole = "MEMBER";
          }
          session.user.name = dbUser.displayName || dbUser.discordTag;
        }
      }
      return session;
    }
  }
};

// Petites aides réutilisées dans les pages/routes API pour vérifier les droits
export function canConfigureRaids(role?: SiteRole) {
  return role === "OFFICIER" || role === "ADMINISTRATEUR";
}
export function canManageRoles(role?: SiteRole) {
  return role === "ADMINISTRATEUR";
}
// Un compte CANDIDAT est connecté mais n'est pas (encore) membre de la
// guilde : à vérifier explicitement sur toute route qui n'était protégée
// que par "avoir une session", puisque n'importe quel compte Discord peut
// désormais se connecter (voir /candidature).
export function isMember(role?: SiteRole) {
  return role !== undefined && role !== "CANDIDAT";
}
