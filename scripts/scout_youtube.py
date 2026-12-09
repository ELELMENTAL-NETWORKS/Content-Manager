"""Scraper de tendencias en YouTube (incluye Shorts) para el agente trend-scout.

Uso:
  python scripts/scout_youtube.py "ia para negocios" "invertir en mexico" --por-busqueda 25 --dias 30
Salida:
  tendencias/AAAA-MM-DD_youtube.csv  (ordenado por vistas/día: lo que está creciendo AHORA)

Sin API key: usa yt-dlp. Solo lee metadatos públicos (título, canal, vistas, fecha, duración).
"""
import argparse, csv, datetime as dt, json, pathlib, subprocess, sys, urllib.parse

RAIZ = pathlib.Path(__file__).resolve().parent.parent


# Filtro de búsqueda de YouTube: subidos ESTE MES + ordenados por vistas (protobuf 08 03 12 02 08 04)
FILTRO_MES_POR_VISTAS = "CAMSAggE"


def buscar(query: str, n: int) -> list[dict]:
    url = f"https://www.youtube.com/results?search_query={urllib.parse.quote_plus(query)}&sp={FILTRO_MES_POR_VISTAS}"
    cmd = [sys.executable, "-m", "yt_dlp", url, "--dump-json", "--skip-download", "--no-warnings",
           "--ignore-errors", "--playlist-end", str(n), "--extractor-args", "youtube:lang=es"]
    out = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8").stdout
    return [json.loads(l) for l in out.splitlines() if l.startswith("{")]


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser()
    ap.add_argument("queries", nargs="+")
    ap.add_argument("--por-busqueda", type=int, default=20)
    ap.add_argument("--dias", type=int, default=30, help="descarta videos más viejos que esto")
    a = ap.parse_args()

    hoy = dt.date.today()
    filas = []
    for q in a.queries:
        for v in buscar(q, a.por_busqueda):
            fecha = v.get("upload_date")
            if not fecha:
                continue
            f = dt.datetime.strptime(fecha, "%Y%m%d").date()
            edad = max(1, (hoy - f).days)
            if edad > a.dias:
                continue
            vistas = v.get("view_count") or 0
            dur = v.get("duration") or 0
            filas.append({
                "busqueda": q,
                "titulo": v.get("title"),
                "canal": v.get("channel"),
                "seguidores_canal": v.get("channel_follower_count") or "",
                "vistas": vistas,
                "likes": v.get("like_count") or "",
                "comentarios": v.get("comment_count") or "",
                "dias": edad,
                "vistas_por_dia": round(vistas / edad),
                "duracion_s": dur,
                "formato": "short" if dur and dur <= 180 else "largo",
                "url": v.get("webpage_url"),
            })

    filas.sort(key=lambda r: r["vistas_por_dia"], reverse=True)
    destino = RAIZ / "tendencias" / f"{hoy.isoformat()}_youtube.csv"
    destino.parent.mkdir(exist_ok=True)
    with destino.open("w", newline="", encoding="utf-8-sig") as fh:
        if filas:
            w = csv.DictWriter(fh, fieldnames=list(filas[0].keys()))
            w.writeheader()
            w.writerows(filas)
    print(f"{len(filas)} videos -> {destino}")
    for r in filas[:10]:
        print(f"{r['vistas_por_dia']:>8}/día  {r['formato']:<5} {r['titulo'][:70]}  ({r['canal']})")


if __name__ == "__main__":
    main()
