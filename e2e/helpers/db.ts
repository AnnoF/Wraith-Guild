import { PrismaClient, type SiteRole, type User } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// Prisma 7 : connexion via l'adaptateur pg (DATABASE_URL vient de .env.test)
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL })
});

// Ordre sans importance pour TRUNCATE ... CASCADE, mais explicite pour
// documenter les tables couvertes par le reset E2E.
const TABLES = [
  "RoleAudit",
  "ApplicationComment",
  "Application",
  "BossRoleAssignment",
  "RaidPlacement",
  "RaidSignup",
  "RaidRun",
  "RaidPhase",
  "Raid",
  "CharacterProfession",
  "Character",
  "RecruitmentStatus",
  "GuildProgressEntry",
  "HallOfFameEntry",
  "GuideEntry",
  "User"
];

export async function resetDb() {
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${TABLES.map((t) => `"${t}"`).join(", ")} CASCADE`);
}

let counter = 0;
function uniqueSuffix() {
  counter += 1;
  return `${Date.now()}-${counter}`;
}

export async function createUser(role: SiteRole, discordTag?: string): Promise<User> {
  const suffix = uniqueSuffix();
  return prisma.user.create({
    data: {
      discordId: `e2e-${suffix}`,
      discordTag: discordTag ?? `${role}-${suffix}`,
      siteRole: role,
      // Le pop-up des étoiles recouvrirait la page et bloquerait les clics.
      seenStarsIntro: true
    }
  });
}
