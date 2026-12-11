// Esquema de Postgres donde viven las tablas del Content Manager.
// Sin la variable se usa "public" (proyecto propio). En el Supabase compartido de Korsego es "capital_morgan",
// y ese esquema debe estar en Supabase → Settings → Data API → Exposed schemas.
// El tipo se fija a "public" solo para TypeScript (no hay tipos generados); en tiempo de ejecución vale lo de la variable.
export const ESQUEMA = (process.env.NEXT_PUBLIC_SUPABASE_SCHEMA || "public") as "public";
