import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";

const PROTECTED = ["/map", "/play", "/profile", "/settings", "/review", "/leaderboard"];
const AUTH_PAGES = ["/login", "/register"];

async function isValid(token: string | undefined): Promise<boolean> {
  if (!token || !process.env.SESSION_SECRET) return false;
  try {
    await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET));
    return true;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const authed = await isValid(token);

  if (PROTECTED.some((p) => pathname.startsWith(p)) && !authed) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (AUTH_PAGES.some((p) => pathname.startsWith(p)) && authed) {
    return NextResponse.redirect(new URL("/map", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/map/:path*",
    "/play/:path*",
    "/profile/:path*",
    "/settings/:path*",
    "/review/:path*",
    "/leaderboard/:path*",
    "/login",
    "/register",
  ],
};
