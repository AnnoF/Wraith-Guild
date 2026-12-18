import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, VIEW_AS_MEMBER_COOKIE } from "@/lib/auth";

// POST : active/désactive la "vue membre" (réservée aux vrais Administrateurs,
// pratique pour tester le site avec les droits d'un Member). Le contrôle se
// fait sur isRealAdmin, qui reste vrai même quand la vue membre est active.
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!session.user.isRealAdmin) {
    return NextResponse.json({ error: "Réservé aux administrateurs" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const enabled = body.enabled === true;

  const res = NextResponse.json({ enabled });
  res.cookies.set(VIEW_AS_MEMBER_COOKIE, enabled ? "1" : "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: enabled ? 60 * 60 * 24 * 30 : 0
  });
  return res;
}
