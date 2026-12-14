import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { cookieOptions, supabaseKey, supabaseUrl } from "./env";

const PERCORSI_PUBBLICI = ["/", "/login", "/auth/confirm"];

/** Rinnova la sessione e manda al login chi non è autenticato. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([key, value]) =>
          response.headers.set(key, value),
        );
      },
    },
  });

  // Non inserire codice tra createServerClient e getClaims: gli utenti
  // potrebbero essere disconnessi in modo casuale.
  const { data } = await supabase.auth.getClaims();

  if (!data && !PERCORSI_PUBBLICI.includes(request.nextUrl.pathname)) {
    const redirect = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}
