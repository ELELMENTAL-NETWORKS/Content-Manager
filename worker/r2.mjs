// Cloudflare R2 (API S3) para el worker: cliente, URLs y subida por partes de archivos grandes.
import { AwsClient } from "aws4fetch";
import fs from "node:fs";
import fsp from "node:fs/promises";

export const R2 = process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET
  ? { aws: new AwsClient({ accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY, service: "s3", region: "auto" }),
      base: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${process.env.R2_BUCKET}` }
  : null;

export const urlR2 = (clave) => `${R2.base}/${clave.split("/").map(encodeURIComponent).join("/")}`;

/** Tamaño del objeto en R2, o null si no existe. */
export async function tamanoEnR2(clave) {
  const r = await R2.aws.fetch(urlR2(clave), { method: "HEAD" });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`R2 HEAD ${r.status}`);
  return Number(r.headers.get("content-length"));
}

const PARTE = 64 * 1024 ** 2; // 64 MB por parte (R2 pide ≥5 MB y todas iguales salvo la última)

/** Sube un archivo local a R2. Hasta 64 MB en un PUT; más grande, por partes (sin límite práctico). */
export async function subirArchivo(abs, clave, tipo = "application/octet-stream") {
  const { size } = await fsp.stat(abs);
  const url = urlR2(clave);
  if (size <= PARTE) {
    const r = await R2.aws.fetch(url, { method: "PUT", body: await fsp.readFile(abs), headers: { "content-type": tipo } });
    if (!r.ok) throw new Error(`R2 PUT ${r.status}`);
    return size;
  }
  const ini = await R2.aws.fetch(`${url}?uploads`, { method: "POST", headers: { "content-type": tipo } });
  if (!ini.ok) throw new Error(`R2 iniciar multiparte ${ini.status}`);
  const uploadId = (await ini.text()).match(/<UploadId>([^<]+)<\/UploadId>/)?.[1];
  if (!uploadId) throw new Error("R2 no devolvió UploadId");
  const q = (extra) => `${url}?${extra}uploadId=${encodeURIComponent(uploadId)}`;
  const partes = [];
  const fh = await fsp.open(abs, "r");
  try {
    for (let n = 1, pos = 0; pos < size; n++, pos += PARTE) {
      const largo = Math.min(PARTE, size - pos);
      const buf = Buffer.alloc(largo);
      await fh.read(buf, 0, largo, pos);
      let r;
      for (let intento = 1; intento <= 3; intento++) {
        r = await R2.aws.fetch(q(`partNumber=${n}&`), { method: "PUT", body: buf }).catch((e) => ({ ok: false, status: e.message }));
        if (r.ok) break;
      }
      if (!r.ok) throw new Error(`R2 parte ${n}: ${r.status}`);
      partes.push(`<Part><PartNumber>${n}</PartNumber><ETag>${r.headers.get("etag")}</ETag></Part>`);
    }
  } catch (e) {
    await R2.aws.fetch(q(""), { method: "DELETE" }).catch(() => {});
    throw e;
  } finally {
    await fh.close();
  }
  const fin = await R2.aws.fetch(q(""), { method: "POST", body: `<CompleteMultipartUpload>${partes.join("")}</CompleteMultipartUpload>`, headers: { "content-type": "application/xml" } });
  const txt = await fin.text();
  if (!fin.ok || /<Error>/.test(txt)) throw new Error(`R2 completar multiparte ${fin.status}`);
  return size;
}

/** Baja un objeto de R2 a un archivo local (vía .descargando para no dejar archivos a medias). */
export async function bajarArchivo(clave, abs) {
  const { Readable } = await import("node:stream");
  const { pipeline } = await import("node:stream/promises");
  const r = await R2.aws.fetch(urlR2(clave));
  if (!r.ok || !r.body) throw new Error(`R2 GET ${r.status}`);
  const tmp = abs + ".descargando";
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(tmp));
  await fsp.rename(tmp, abs);
}
