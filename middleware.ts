import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verifyToken } from "@/lib/server/token";

/** First line of defence for pages. Every API route and server layout checks the session again. */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifyToken(req.cookies.get(COOKIE)?.value);
  const portal = pathname.startsWith("/client") ? "client" : pathname.startsWith("/freelancer") ? "freelancer" : null;

  if (portal) {
    if (!session) {
      const url = req.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url);
    }
    if (session.role !== portal) {
      const url = req.nextUrl.clone();
      url.pathname = `/${session.role}/dashboard`;
      url.search = "";
      return NextResponse.redirect(url);
    }
  }
  if (session && (pathname === "/login" || pathname === "/register")) {
    const url = req.nextUrl.clone();
    url.pathname = `/${session.role}/dashboard`;
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/client/:path*", "/freelancer/:path*", "/login", "/register"] };
