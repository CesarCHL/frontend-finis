import type { ReactNode } from 'react'

interface EstadoVacioProps {
  icono: string
  titulo: string
  detalle: string
  children?: ReactNode
}

function EstadoVacio({ icono, titulo, detalle, children }: EstadoVacioProps) {
  return (
    <div className="finis-empty">
      <span className="finis-empty-icon" aria-hidden="true">{icono}</span>
      <div>
        <p className="finis-empty-title">{titulo}</p>
        <p className="finis-empty-detail">{detalle}</p>
        {children}
      </div>
    </div>
  )
}

export default EstadoVacio
