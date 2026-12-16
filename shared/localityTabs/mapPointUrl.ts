/** Link de pesquisa direta no Google Maps com coordenadas reais do ponto. */
export function mapPointUrl(
  query: string,
  latitude?: number | string | null,
  longitude?: number | string | null
): string {
  const coords =
    latitude !== null &&
    latitude !== undefined &&
    longitude !== null &&
    longitude !== undefined
      ? ` ${latitude},${longitude}`
      : "";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query + coords)}`;
}
