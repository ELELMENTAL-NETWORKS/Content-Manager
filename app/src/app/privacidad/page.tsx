import type { Metadata } from "next";

// Página pública (sin sesión): la piden Google y Meta para autorizar la app a publicar en las cuentas de Eric.
export const metadata: Metadata = { title: "Política de privacidad · Content Manager" };

export default function Privacidad() {
  return (
    <main className="marco" style={{ maxWidth: 760 }}>
      <div><p className="rotulo">Capital Morgan</p><h1 className="titulo">Política de privacidad</h1></div>
      <div className="caja"><div className="caja-cuerpo" style={{ lineHeight: 1.6 }}>
        <p><strong>Content Manager</strong> es una herramienta privada de Capital Morgan que usa únicamente su administrador para preparar, programar y medir el contenido de sus propias cuentas en redes sociales (Instagram, YouTube y TikTok). No está abierta al público ni tiene usuarios externos.</p>
        <h2 className="rotulo-fuerte">Qué datos usa</h2>
        <ul>
          <li><strong>YouTube (Google):</strong> con la autorización del dueño del canal, sube los videos que él aprueba y lee las estadísticas de esos videos (vistas, retención, me gusta, comentarios).</li>
          <li><strong>Instagram (Meta):</strong> publica los Reels que el dueño de la cuenta programa y lee sus estadísticas.</li>
          <li><strong>TikTok:</strong> con la autorización del titular de la cuenta, publica los videos que él aprueba y lee la información básica de su perfil y las estadísticas de esos videos.</li>
          <li>Los videos, textos y métricas se guardan en la base de datos y el almacenamiento privados de la herramienta.</li>
        </ul>
        <h2 className="rotulo-fuerte">Qué no hace</h2>
        <ul>
          <li>No vende, comparte ni transfiere datos a terceros.</li>
          <li>No usa los datos para publicidad ni para entrenar modelos.</li>
          <li>No accede a cuentas de otras personas.</li>
        </ul>
        <p>El uso de la información recibida de las APIs de Google se ajusta a la <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Política de datos de usuario de los servicios de API de Google</a>, incluidos los requisitos de uso limitado. Esta herramienta usa los Servicios de API de YouTube; consulta las <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">Condiciones de YouTube</a> y la <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Política de privacidad de Google</a>.</p>
        <h2 className="rotulo-fuerte">Cómo retirar el acceso</h2>
        <p>El permiso se puede revocar en cualquier momento desde <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">myaccount.google.com/permissions</a> (Google), desde la configuración de integraciones comerciales de Meta o desde Configuración y privacidad → Seguridad → Apps y servicios en TikTok. Al revocarlo, la herramienta deja de publicar y de leer estadísticas, y sus datos guardados se pueden borrar a petición del administrador.</p>
        <p className="suave" style={{ fontSize: 13 }}>Última actualización: 10 de diciembre de 2026.</p>
      </div></div>
    </main>
  );
}
