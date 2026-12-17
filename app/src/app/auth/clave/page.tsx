import { AuthLayout } from "@/components/AuthLayout";
import { CambiarClave } from "@/components/CambiarClave";
export default function NuevaClave() { return <AuthLayout><div><p className="rotulo">Content Manager / Seguridad</p><h1 className="titulo" style={{ marginTop: 16 }}>Nueva contraseña</h1></div><CambiarClave recuperacion /></AuthLayout>; }
