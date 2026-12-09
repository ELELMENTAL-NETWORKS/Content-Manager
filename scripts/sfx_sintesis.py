"""Pack de efectos de sonido SINTETIZADOS (sin samples de terceros, sin derechos ajenos).

Uso:  python scripts/sfx_sintesis.py          -> recursos/sfx/<nombre>.wav  (48 kHz, mono, 16 bit)
Si Eric trae su propio pack, basta con sustituir los .wav con el mismo nombre (el mapa de sonidos del perfil no cambia).
"""
import pathlib, wave
import numpy as np

SR = 48000
DEST = pathlib.Path(__file__).resolve().parent.parent / "recursos" / "sfx"
rng = np.random.default_rng(7)


def t(d):
    return np.linspace(0, d, int(SR * d), endpoint=False)


def env(n, a=0.005, r=None, curva=6.0):
    """ataque lineal + caída exponencial"""
    x = np.ones(n)
    na = max(1, int(SR * a))
    x[:na] = np.linspace(0, 1, na)
    x[na:] = np.exp(-curva * np.linspace(0, 1, n - na)) if r is None else np.exp(-np.linspace(0, r, n - na))
    return x


def lowpass(x, corte):
    """un polo, corte en Hz (escalar o array)"""
    corte = np.broadcast_to(np.asarray(corte, float), x.shape)
    a = np.exp(-2 * np.pi * corte / SR)
    y = np.zeros_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a[i]) * x[i] + a[i] * acc
        y[i] = acc
    return y


def bandpass(x, lo, hi):
    return lowpass(x, hi) - lowpass(x, lo)


def tono(f, d, tipo="sin"):
    ph = 2 * np.pi * np.cumsum(np.broadcast_to(np.asarray(f, float), t(d).shape)) / SR
    if tipo == "sin":
        return np.sin(ph)
    if tipo == "tri":
        return 2 / np.pi * np.arcsin(np.sin(ph))
    return np.sign(np.sin(ph))


def ruido(d):
    return rng.uniform(-1, 1, int(SR * d))


def campana(f, d, parciales=((1, 1), (2.76, 0.4), (5.4, 0.2))):
    x = sum(a * tono(f * m, d) * env(int(SR * d), 0.002, curva=5 + 3 * m) for m, a in parciales)
    return x


def unir(*partes, hueco=0.0):
    out = []
    for p in partes:
        out += [p, np.zeros(int(SR * hueco))]
    return np.concatenate(out[:-1])


def guardar(nombre, x, pico=0.8):
    x = x - np.mean(x)
    x = x / (np.max(np.abs(x)) + 1e-9) * pico
    fade = min(len(x), int(SR * 0.004))
    x[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(str(DEST / f"{nombre}.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def main():
    DEST.mkdir(parents=True, exist_ok=True)
    # Transiciones
    d = 0.55; n = int(SR * d); s = np.sin(np.linspace(0, np.pi, n)) ** 2
    guardar("whoosh", bandpass(ruido(d), np.linspace(300, 2500, n), np.linspace(1500, 9000, n)) * s)
    d = 0.8; n = int(SR * d); s = np.sin(np.linspace(0, np.pi, n)) ** 2
    guardar("whoosh_grave", lowpass(ruido(d), np.linspace(200, 900, n)) * s + 0.3 * tono(np.linspace(90, 45, n), d) * s)
    d = 0.22; n = int(SR * d); s = np.sin(np.linspace(0, np.pi, n)) ** 3
    guardar("swish", bandpass(ruido(d), np.linspace(2000, 5000, n), np.linspace(6000, 14000, n)) * s, 0.6)
    d = 0.35; n = int(SR * d)
    g = np.repeat(ruido(d)[::300], 300)[:n] * (rng.uniform(0, 1, n // 1200 + 1).repeat(1200)[:n] > 0.4)
    guardar("glitch", g * env(n, 0.001, curva=3) + 0.4 * tono(np.where(np.arange(n) % 4800 < 2400, 220, 330), d, "sq") * env(n, 0.001, curva=4), 0.55)
    # Titulares
    d = 0.9; n = int(SR * d)
    guardar("impacto", tono(np.linspace(110, 38, n), d) * env(n, 0.002, curva=5) + 0.5 * lowpass(ruido(d), 400) * env(n, 0.001, curva=18))
    d = 0.35; n = int(SR * d)
    guardar("golpe_suave", tono(np.linspace(160, 80, n), d) * env(n, 0.003, curva=9), 0.6)
    d = 1.4; n = int(SR * d); sube = np.linspace(0, 1, n) ** 2
    guardar("riser", (bandpass(ruido(d), np.linspace(400, 3000, n), np.linspace(2000, 12000, n)) + 0.25 * tono(np.linspace(200, 900, n), d, "tri")) * sube, 0.6)
    # Interfaz y listas
    d = 0.12; n = int(SR * d)
    guardar("pop", tono(np.linspace(500, 900, n), d) * env(n, 0.001, curva=14), 0.65)
    guardar("pop_agudo", tono(np.linspace(800, 1400, n), d) * env(n, 0.001, curva=14), 0.6)
    d = 0.18; n = int(SR * d)
    guardar("bloop", tono(np.linspace(300, 700, n) + 60 * np.sin(np.linspace(0, 6 * np.pi, n)), d) * env(n, 0.002, curva=8), 0.6)
    d = 0.04; n = int(SR * d)
    guardar("tic", bandpass(ruido(d), 2500, 8000) * env(n, 0.0005, curva=30) + 0.5 * tono(2600, d) * env(n, 0.0005, curva=40), 0.5)
    d = 0.05; n = int(SR * d)
    guardar("clic", bandpass(ruido(d), 1500, 6000) * env(n, 0.0003, curva=45), 0.55)
    teclas = np.zeros(int(SR * 0.9))
    for i in range(9):
        k = bandpass(ruido(0.035), 1200, 7000) * env(int(SR * 0.035), 0.0003, curva=35) * rng.uniform(0.5, 1)
        p = int(SR * (0.02 + i * 0.095 + rng.uniform(-0.02, 0.02)))
        teclas[p:p + len(k)] += k
    guardar("teclas", teclas, 0.5)
    # Cifras y resultados
    guardar("ding", campana(1320, 0.9), 0.55)
    guardar("caja", unir(campana(2093, 0.12), campana(2637, 0.7), hueco=0.0), 0.55)
    guardar("notificacion", unir(campana(988, 0.18), campana(1319, 0.6)), 0.55)
    guardar("exito", unir(*[campana(f, 0.16 if i < 2 else 0.7) for i, f in enumerate((784, 988, 1175))]), 0.55)
    d = 0.22; n = int(SR * d)
    e = tono(np.linspace(240, 200, n), d, "sq")
    guardar("error", unir(lowpass(e, 2500) * env(n, 0.003, curva=3), lowpass(tono(np.linspace(190, 150, n), d, "sq"), 2500) * env(n, 0.003, curva=3), hueco=0.04), 0.45)
    print("\n".join(sorted(p.name for p in DEST.glob("*.wav"))))


if __name__ == "__main__":
    main()
