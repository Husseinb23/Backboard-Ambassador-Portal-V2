import { NextResponse, type NextRequest } from "next/server";

// Cheap gate: no session cookie -> login. The real session check (DB lookup,
// role) happens on the server in lib/auth.ts for every page, action and route.
export function middleware(req: NextRequest) {
  if (process.env.PUBLIC_DEMO !== "false") return NextResponse.next();
  if (!req.cookies.get("bb_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|api|_next|favicon.ico).*)"],
};
