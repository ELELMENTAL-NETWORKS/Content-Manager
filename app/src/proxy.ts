import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ESQUEMA } from "@/lib/supabase/esquema";

// Solo deja pasar a usuarios con sesión; el resto va a /login.
// Quién puede VER datos lo decide la base (RLS + tabla admins).
export async function proxy(request: NextRequest) {
  const ruta = request.nextUrl.pathname;
  // Los recursos de marca no requieren una consulta de autenticación.
  if (ruta.startsWith("/marca/")) return NextResponse.next();
  let response = NextResponse.next({ request });
  const sb = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      db: { schema: ESQUEMA },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (lista) => {
          lista.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          lista.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  // Si Supabase manda el enlace a la raíz (Site URL) en vez de /auth/callback, reenvíalo ahí.
  const q = request.nextUrl.searchParams;
  if (!ruta.startsWith("/auth") && !ruta.startsWith("/tiktok/callback") && (q.has("code") || q.has("token_hash") || q.has("error_description"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    return NextResponse.redirect(url);
  }
  const { data } = await sb.auth.getUser();
  const publica = ruta.startsWith("/login") || ruta.startsWith("/auth") || ruta.startsWith("/privacidad") || ruta.startsWith("/terminos") || ruta.startsWith("/tiktok/callback") || ruta === "/brief" || ruta === "/api/brief-chat";
  if (!data.user && !publica) {
    if (ruta.startsWith("/api/")) return NextResponse.json({ error: "Tu sesión venció. Vuelve a entrar." }, { status: 401 });
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    const redireccion = NextResponse.redirect(url);
    response.cookies.getAll().forEach(c => redireccion.cookies.set(c));
    return redireccion;
  }
  return response;
}

export const config = {
  matcher: ["/((?!api/vigia|_next/static|_next/image|favicon.svg|.*\\.(?:svg|png|webp|jpg|txt)$).*)"],
};
