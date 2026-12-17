import type { ClienteVista, LocalVista } from "./reglas";

/** Cuerpo documentado de POST https://api.walletwallet.dev/api/passes.
 * No ejecuta llamadas: conectar credencial autorizada antes de habilitar emisión. */
export function datosWallet(local: LocalVista, cliente: ClienteVista, urlPase: string) {
  return {
    logoText: local.nombre,
    organizationName: local.nombre,
    barcodeValue: cliente.id,
    barcodeFormat: "QR" as const,
    barcodeAltText: cliente.codigo_corto ?? "",
    primaryFields: [{ label: "Alumno", value: cliente.nombre }],
    secondaryFields: [{ label: "Sellos", value: `${cliente.sellos_actuales} / ${local.meta_sellos}` }],
    backFields: [{ label: "Mi Pase", value: urlPase }],
  };
}