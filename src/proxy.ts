import { NextResponse, type NextRequest } from "next/server";

// Un link de invitación abierto sin sesión lleva a crear cuenta y luego de vuelta al torneo.
export function proxy(request: NextRequest) {
  if (request.cookies.has("por3_session")) return NextResponse.next();
  const url = new URL("/registro", request.url);
  url.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = { matcher: "/torneos/:id((?!nuevo)[^/]+)" };
