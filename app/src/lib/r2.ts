import { AwsClient } from "aws4fetch";
import { supabaseServidor } from "@/lib/supabase/server";

// Cloudflare R2 (API compatible con S3). Las llaves viven solo en Vercel (variables de servidor, sin NEXT_PUBLIC).
let cliente: AwsClient | null = null;

export function r2Configurado() {
  return !!(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET);
}

function r2() {
  if (!cliente) {
    cliente = new AwsClient({
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
      service: "s3",
      region: "auto",
    });
  }
  return cliente;
}

const urlObjeto = (clave: string) =>
  `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${process.env.R2_BUCKET}/${clave.split("/").map(encodeURIComponent).join("/")}`;

/** URL firmada para subir (PUT) o ver (GET) un objeto. Caduca en `segundos`. */
export async function urlFirmada(clave: string, metodo: "PUT" | "GET", segundos = 3600) {
  const url = new URL(urlObjeto(clave));
  url.searchParams.set("X-Amz-Expires", String(segundos));
  const firmada = await r2().sign(url.toString(), { method: metodo, aws: { signQuery: true } });
  return firmada.url;
}

/** Sesión válida y correo en la tabla admins; si no, null. */
export async function adminActual() {
  const sb = await supabaseServidor();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: esAdmin } = await sb.rpc("is_admin");
  return esAdmin ? sb : null;
}
