// Teléfonos de contacto: lada por país + número. Se guardan como "+52 9517758120" en clientes.contacto_telefono,
// así el enlace de WhatsApp (wa.me) solo tiene que quitar lo que no sea dígito.

export type Pais = { iso: string; nombre: string; lada: string };

// México primero (país por defecto); después América, de norte a sur, y España.
export const PAISES: Pais[] = [
  { iso: "MX", nombre: "México", lada: "52" },
  { iso: "US", nombre: "Estados Unidos", lada: "1" },
  { iso: "CA", nombre: "Canadá", lada: "1" },
  { iso: "GT", nombre: "Guatemala", lada: "502" },
  { iso: "SV", nombre: "El Salvador", lada: "503" },
  { iso: "HN", nombre: "Honduras", lada: "504" },
  { iso: "NI", nombre: "Nicaragua", lada: "505" },
  { iso: "CR", nombre: "Costa Rica", lada: "506" },
  { iso: "PA", nombre: "Panamá", lada: "507" },
  { iso: "CU", nombre: "Cuba", lada: "53" },
  { iso: "DO", nombre: "República Dominicana", lada: "1" },
  { iso: "PR", nombre: "Puerto Rico", lada: "1" },
  { iso: "CO", nombre: "Colombia", lada: "57" },
  { iso: "VE", nombre: "Venezuela", lada: "58" },
  { iso: "EC", nombre: "Ecuador", lada: "593" },
  { iso: "PE", nombre: "Perú", lada: "51" },
  { iso: "BO", nombre: "Bolivia", lada: "591" },
  { iso: "CL", nombre: "Chile", lada: "56" },
  { iso: "AR", nombre: "Argentina", lada: "54" },
  { iso: "UY", nombre: "Uruguay", lada: "598" },
  { iso: "PY", nombre: "Paraguay", lada: "595" },
  { iso: "BR", nombre: "Brasil", lada: "55" },
  { iso: "ES", nombre: "España", lada: "34" },
];

export const PAIS_DEFECTO = PAISES[0];

/** Separa un teléfono guardado en país y número. Sin "+" se asume México (datos capturados antes de la lada). */
export function separarTelefono(valor: string | null | undefined): { iso: string; numero: string } {
  const v = (valor ?? "").trim();
  if (!v.startsWith("+")) return { iso: PAIS_DEFECTO.iso, numero: v.replace(/\D/g, "") };
  const digitos = v.replace(/\D/g, "");
  // La lada más larga que coincida gana (ej. 593 antes que 59…); con +1 se queda Estados Unidos.
  const pais = [...PAISES].sort((a, b) => b.lada.length - a.lada.length).find(p => digitos.startsWith(p.lada));
  if (!pais) return { iso: PAIS_DEFECTO.iso, numero: digitos };
  return { iso: pais.iso, numero: digitos.slice(pais.lada.length) };
}

/** Une país y número en el formato que se guarda. Sin número no se guarda nada. */
export function unirTelefono(iso: string, numero: string): string {
  const n = numero.replace(/\D/g, "");
  if (!n) return "";
  const pais = PAISES.find(p => p.iso === iso) ?? PAIS_DEFECTO;
  return `+${pais.lada} ${n}`;
}
