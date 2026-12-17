import { Ajustes } from "@/components/Ajustes";
export default async function PaginaAjustes({ searchParams }: { searchParams: Promise<{ seccion?: string }> }) {
  const { seccion } = await searchParams;
  return <Ajustes seccion={seccion ?? "equipo"} />;
}
