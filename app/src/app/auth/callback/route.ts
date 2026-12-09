import { NextResponse, type NextRequest } from "next/server";
import { supabaseServidor } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const codigo = request.nextUrl.searchParams.get("code");
  if (codigo) {
    const sb = await supabaseServidor();
    await sb.auth.exchangeCodeForSession(codigo);
  }
  return NextResponse.redirect(new URL("/", request.url));
}
