"use client";
import { createBrowserClient } from "@supabase/ssr";
import { ESQUEMA } from "./esquema";

let cliente: ReturnType<typeof createBrowserClient> | null = null;

export function supabase() {
  if (!cliente) {
    cliente = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { db: { schema: ESQUEMA } },
    );
  }
  return cliente;
}
