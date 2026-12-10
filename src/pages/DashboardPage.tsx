import EstadoVacio from '../components/EstadoVacio'
import { useState } from 'react'
import { iconoCategoria } from '../lib/iconoCategoria'
import { MONTHLY_SUMMARY, TRANSACTIONS } from '../api/operations'
import GraficaPastel from '../components/GraficaPastel'
import MensajeError from '../components/MensajeError'
import Spinner from '../components/Spinner'
import { useGql } from '../hooks/useGql'
import { ETIQUETA_TIPO, formatoFecha, formatoMoneda, MESES } from '../lib/format'
import type { Alcance, Movimiento, MonthlySummary, Periodo } from '../types/finis'

interface DashboardPageProps {
  periodo: Periodo
  alcance: Alcance
  onVerMovimientos: (categoriaId?: string) => void
}

function Ojo({ cerrado = false }: { cerrado?: boolean }) {
  return <svg className="balance-eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.5" />{cerrado && <path d="M3 3l18 18" />}</svg>
}

function MontoOculto() { return <span className="hidden-amount" aria-label="Monto oculto"><Ojo cerrado /></span> }

function DashboardPage({ periodo, alcance, onVerMovimientos }: DashboardPageProps) {
  const [mostrarMontos, setMostrarMontos] = useState(true)
  const resumen = useGql<{ monthlySummary: MonthlySummary }>(MONTHLY_SUMMARY, { ...periodo, ...alcance })
  const recientes = useGql<{ transactions: Movimiento[] }>(TRANSACTIONS, { ...periodo, ...alcance, limit: 5 })

  if (resumen.loading) return <Spinner />
  if (resumen.error || !resumen.data) return <MensajeError mensaje={resumen.error ?? 'Sin datos'} onReintentar={resumen.reload} />

  const r = resumen.data.monthlySummary
  const gastos = r.byCategory.filter((c) => c.type.toLowerCase() === 'expense' && Number(c.total) > 0).sort((a, b) => Number(b.total) - Number(a.total))

  return (
    <div className="editorial-dashboard">
      <button type="button" className="balance-privacy" aria-pressed={!mostrarMontos} onClick={() => setMostrarMontos((actual) => !actual)}><Ojo cerrado={!mostrarMontos} />{mostrarMontos ? 'Ocultar montos' : 'Mostrar montos'}</button>
      <section className="balance-hero" aria-labelledby="balance-titulo">
        <div className="balance-side"><span>Ingresos</span><strong>{mostrarMontos ? formatoMoneda(r.totalIncome) : <MontoOculto />}</strong></div>
        <div className="balance-central"><h1 id="balance-titulo">Balance del mes</h1><p className="balance-amount" key={`${periodo.month}-${periodo.year}`}>{mostrarMontos ? formatoMoneda(r.balance) : <MontoOculto />}</p><span>{MESES[periodo.month - 1]} {periodo.year} · {r.transactionCount} {r.transactionCount === 1 ? 'movimiento' : 'movimientos'}</span></div>
        <div className="balance-side"><span>Gastos</span><strong>{mostrarMontos ? formatoMoneda(r.totalExpense) : <MontoOculto />}</strong></div>
      </section>

      <div className="editorial-grid">
        <section className="editorial-panel" aria-labelledby="movimientos-titulo">
          <div className="editorial-heading"><h2 id="movimientos-titulo">Últimos movimientos</h2><button type="button" onClick={() => onVerMovimientos()}>Ver todos →</button></div>
          {recientes.loading ? <Spinner /> : recientes.error ? <MensajeError mensaje={recientes.error} onReintentar={recientes.reload} /> : (recientes.data?.transactions.length ?? 0) === 0 ? <EstadoVacio icono="⇄" titulo="Empieza con un movimiento" detalle="Registra un gasto o ingreso para verlo en tu balance.">
            <button type="button" className="finis-button finis-empty-action" onClick={() => onVerMovimientos()}>
              Registrar movimiento →
            </button>
          </EstadoVacio> : (
            <ul className="editorial-list">{recientes.data?.transactions.map((m) => {
              const ingreso = m.type === 'INCOME' || m.type === 'REFUND'
              return <li key={m.id}><div className="movement-icon" aria-hidden="true">{iconoCategoria(m.category?.name)}</div><div className="movement-info"><strong>{m.merchant?.name ?? m.description ?? 'Sin descripción'}</strong><span>{m.category?.name ?? ETIQUETA_TIPO[m.type]} · {m.owner.name}</span></div><div className="movement-amount"><strong className={ingreso ? 'income' : 'expense'}>{mostrarMontos ? `${ingreso ? '+' : '-'}${formatoMoneda(m.amount)}` : <MontoOculto />}</strong><span>{formatoFecha(m.occurredAt)}</span></div></li>
            })}</ul>
          )}
        </section>

        <section className="editorial-panel" aria-labelledby="categorias-titulo">
          <div className="editorial-heading"><h2 id="categorias-titulo">Gastos por categoría</h2><strong>{mostrarMontos ? formatoMoneda(r.totalExpense) : <MontoOculto />}</strong></div>
          {gastos.length === 0 ? <EstadoVacio icono="◔" titulo="Todavía no hay gastos" detalle="La gráfica se llenará al registrar gastos en el mes seleccionado." /> : <>{mostrarMontos && <GraficaPastel datos={gastos.map((c) => ({ id: c.categoryId, etiqueta: c.categoryName, valor: Number(c.total) }))} centro={formatoMoneda(r.totalExpense)} onSeleccionar={onVerMovimientos} />}<p className="category-hint">Selecciona una categoría para ver sus movimientos</p><ul className="category-links">{gastos.map((c) => <li key={c.categoryId}><button type="button" onClick={() => onVerMovimientos(c.categoryId)}><span>{c.categoryName}</span><strong>{mostrarMontos ? formatoMoneda(c.total) : <MontoOculto />} →</strong></button></li>)}</ul></>}
        </section>
      </div>
    </div>
  )
}

export default DashboardPage
