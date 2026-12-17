import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServidor } from "@/lib/supabase/server";
import { destinoAuth } from "@/lib/permisos";

// Recibe el enlace del correo. Acepta las dos formas en que Supabase lo manda:
//  · ?code=…              (PKCE: requiere abrirlo en el MISMO navegador donde se pidió)
//  · ?token_hash=…&type=… (funciona en cualquier navegador)
// Si algo falla, regresa a /login con el motivo visible en vez de tragarse el error.
export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const aLogin = (motivo: string) => {
    const url = new URL("/login", request.url);
    url.searchParams.set("error", motivo);
    return NextResponse.redirect(url);
  };

  const errorSupabase = p.get("error_description") || p.get("error");
  if (errorSupabase) return aLogin(errorSupabase);

  const sb = await supabaseServidor();
  const codigo = p.get("code");
  const tokenHash = p.get("token_hash");
  const tipo = p.get("type") as EmailOtpType | null;

  if (tokenHash && tipo) {
    const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type: tipo });
    if (error) return aLogin(error.message);
  } else if (codigo) {
    const { error } = await sb.auth.exchangeCodeForSession(codigo);
    if (error) {
      console.error("[auth/callback] exchangeCodeForSession:", error.message);
      return aLogin(
        /verifier/i.test(error.message)
          ? "Abre el enlace en el mismo navegador donde lo pediste (no en la app de correo ni en otro navegador)."
          : error.message,
      );
    }
  } else {
    // Los enlaces Auth con fragmento llegan sin token al servidor. El navegador
    // conserva el fragmento al redirigir y la página de retorno lo consume una vez.
    const retorno = new URL("/auth/retorno", request.url);
    retorno.searchParams.set("next", destinoAuth(p.get("next")));
    return NextResponse.redirect(retorno);
  }

  const destino = tipo === "recovery" ? "/auth/clave" : tipo === "invite" ? "/auth/invitacion" : destinoAuth(p.get("next"));
  return NextResponse.redirect(new URL(destino, request.url));
}
