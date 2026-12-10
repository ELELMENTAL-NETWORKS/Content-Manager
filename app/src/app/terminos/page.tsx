import type { Metadata } from "next";

// Página pública (sin sesión): la piden TikTok y otras plataformas para registrar la app.
export const metadata: Metadata = { title: "Términos del servicio · Content Manager" };

export default function Terminos() {
  return (
    <main className="marco" style={{ maxWidth: 760 }}>
      <div><p className="rotulo">Capital Morgan</p><h1 className="titulo">Términos del servicio</h1></div>
      <div className="caja"><div className="caja-cuerpo" style={{ lineHeight: 1.6 }}>
        <p><strong>Content Manager</strong> es una herramienta interna de Capital Morgan para preparar, programar, publicar y medir el contenido de sus propias cuentas en redes sociales (Instagram, YouTube y TikTok).</p>
        <h2 className="rotulo-fuerte">Uso</h2>
        <ul>
          <li>Solo la usa el administrador de Capital Morgan, con sus propias cuentas. No se ofrece al público ni a terceros.</li>
          <li>Cada publicación la aprueba y programa el titular de la cuenta antes de que salga.</li>
          <li>El contenido publicado es responsabilidad de su titular y debe cumplir las normas de cada plataforma (Instagram, YouTube y TikTok).</li>
        </ul>
        <h2 className="rotulo-fuerte">Plataformas de terceros</h2>
        <p>La herramienta se conecta a las APIs oficiales de Meta, Google (YouTube) y TikTok con el permiso del titular, y se rige además por los términos de cada plataforma. El permiso se puede retirar en cualquier momento desde la configuración de cada una.</p>
        <h2 className="rotulo-fuerte">Datos</h2>
        <p>El tratamiento de datos se describe en la <a href="/privacidad">Política de privacidad</a>.</p>
        <h2 className="rotulo-fuerte">Cambios</h2>
        <p>Estos términos pueden actualizarse; la versión vigente es la publicada en esta página.</p>
        <p className="suave" style={{ fontSize: 13 }}>Última actualización: 10 de diciembre de 2026.</p>
      </div></div>
    </main>
  );
}
