/** Iconos orientativos; las categorías personalizadas siempre tienen un símbolo neutro. */
export function iconoCategoria(nombre?: string | null): string {
  const texto = (nombre ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (/comida|aliment|supermerc|restaurante|despensa/.test(texto)) return '♨'
  if (/transporte|gasolina|uber/.test(texto)) return '➜'
  if (/salud|farmacia|medic/.test(texto)) return '✚'
  if (/hogar|casa|renta/.test(texto)) return '⌂'
  if (/nomina|sueldo|ingreso/.test(texto)) return '↙'
  if (/servicio|internet|luz/.test(texto)) return '⚡'
  return '◇'
}
