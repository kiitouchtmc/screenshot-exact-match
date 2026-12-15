import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "EYEXEL artes marciales — Acceso al pase" },
      { name: "description", content: "Acceso al pase personal de EYEXEL artes marciales." },
      { property: "og:title", content: "EYEXEL artes marciales — Acceso al pase" },
      { property: "og:description", content: "Acceso al pase personal de EYEXEL artes marciales." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/pase" });
  },
});
