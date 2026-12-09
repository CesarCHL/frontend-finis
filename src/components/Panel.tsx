import type { ReactNode } from 'react'

interface PanelProps {
  titulo: string
  children: ReactNode
}

function Panel({ titulo, children }: PanelProps) {
  return (
    <section className="finis-panel">
      <h2 className="finis-panel-title">
        {titulo}
      </h2>
      {children}
    </section>
  )
}

export default Panel
