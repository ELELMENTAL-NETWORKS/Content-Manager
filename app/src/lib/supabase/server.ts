import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { ESQUEMA } from "./esquema";

export async function supabaseServidor() {
  const almacen = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      db: { schema: ESQUEMA },
      cookies: {
        getAll: () => almacen.getAll(),
        setAll: (lista) => {
          try { lista.forEach(({ name, value, options }) => almacen.set(name, value, options)); } catch { /* en Server Components no se puede escribir */ }
        },
      },
    },
  );
}
