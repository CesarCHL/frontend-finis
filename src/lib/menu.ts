import type { Seccion } from '../components/Sidebar'

export interface MenuItem {
  order: number
  path: string | null
  children?: MenuItem[]
}

/** Rutas del backend que tienen pantalla en la web. Importar vive dentro de Movimientos. */
const RUTAS: Record<string, Seccion> = {
  '/inicio': 'dashboard',
  '/movimientos': 'movimientos',
  '/comercios': 'establecimientos',
  '/categorias': 'categorias',
  '/presupuestos': 'presupuestos',
  '/tarjetas': 'tarjetas',
  '/familia': 'familia',
}

/** Secciones permitidas según `myMenu`; si falla o llega vacío, se muestran todas. */
export function seccionesDelMenu(menu: MenuItem[] | undefined): Seccion[] {
  const aplanar = (nodos: MenuItem[]): MenuItem[] =>
    [...nodos]
      .sort((a, b) => a.order - b.order)
      .flatMap((n) => [n, ...aplanar(n.children ?? [])])

  const secciones = aplanar(menu ?? []).flatMap((n) => {
    const seccion = n.path ? RUTAS[n.path] : undefined
    return seccion ? [seccion] : []
  })
  return secciones.length ? [...new Set(secciones)] : Object.values(RUTAS)
}
