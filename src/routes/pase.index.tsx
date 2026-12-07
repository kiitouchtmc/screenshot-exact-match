import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { PantallaCentral } from "@/components/dojo";

export const Route = createFileRoute("/pase/")({
  head: () => ({
    meta: [
      { title: "Mi Pase — EYEXEL artes marciales" },
      { name: "description", content: "Abre tu Pase de Alumno de EYEXEL artes marciales para ver tus sellos, tu plan y tus avisos." },
      { property: "og:title", content: "Mi Pase — EYEXEL artes marciales" },
      { property: "og:description", content: "Tu Pase de Alumno: sellos, plan y avisos del dojo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PaseInicio,
});

function PaseInicio() {
  const navigate = useNavigate();
  useEffect(() => {
    const id = window.localStorage.getItem("pase_id");
    if (id) void navigate({ to: "/pase/$id", params: { id }, replace: true });
  }, [navigate]);

  return (
    <PantallaCentral titulo="EYEXEL artes marciales">
      <p className="text-center text-muted-foreground">
        Para ver tu Pase de Alumno abre el enlace personal de tu Credencial Digital. Si aún no lo tienes, pídelo en recepción.
      </p>
    </PantallaCentral>
  );
}
