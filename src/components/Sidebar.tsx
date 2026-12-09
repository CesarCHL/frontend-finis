export type Seccion =
  | 'dashboard'
  | 'movimientos'
  | 'establecimientos'
  | 'categorias'
  | 'presupuestos'
  | 'tarjetas'
  | 'familia'

const SECCIONES: { id: Seccion; etiqueta: string; icono: string }[] = [
  { id: 'dashboard', etiqueta: 'Inicio', icono: 'M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z' },
  { id: 'movimientos', etiqueta: 'Movimientos', icono: 'M3 8h17m-4-4 4 4-4 4m5 4H4m4-4-4 4 4 4' },
  { id: 'establecimientos', etiqueta: 'Establecimientos', icono: 'M4 11v10h16V11M3 8l2-5h14l2 5v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM9 21v-6h6v6' },
  { id: 'categorias', etiqueta: 'Categorías y grupos', icono: 'M3 4v7l9 9a2 2 0 0 0 3 0l5-5a2 2 0 0 0 0-3l-9-9H4a1 1 0 0 0-1 1zm4 3h.01' },
  { id: 'presupuestos', etiqueta: 'Presupuestos', icono: 'M3 3v18h18M8 16v-4m5 4V8m5 8V5' },
  { id: 'tarjetas', etiqueta: 'Tarjetas', icono: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18m-14 5h3' },
  { id: 'familia', etiqueta: 'Familia', icono: 'M15 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-4m-2-11a4 4 0 0 1 0 8M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z' },
]

interface SidebarProps {
  visibles: Seccion[]
  seleccionada: Seccion
  onSeleccionar: (seccion: Seccion) => void
}

function Sidebar({ visibles, seleccionada, onSeleccionar }: SidebarProps) {
  return (
    <aside className="finis-sidebar">
      <ul className="flex flex-col gap-2">
        {visibles.flatMap((id) => SECCIONES.filter((s) => s.id === id)).map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onSeleccionar(s.id)}
              className={`finis-nav-link ${seleccionada === s.id ? 'active' : ''}`}
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="shrink-0"
              >
                <path d={s.icono} />
              </svg>
              <span>{s.etiqueta}</span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}

export default Sidebar
