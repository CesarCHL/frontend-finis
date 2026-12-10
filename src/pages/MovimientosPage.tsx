import EstadoVacio from '../components/EstadoVacio'
import { iconoCategoria } from '../lib/iconoCategoria'
import { useRef, useState } from 'react'
import ImportarEstadoCuenta from '../components/ImportarEstadoCuenta'
import { gql } from '../api/client'
import { CATEGORIES, CREATE_TRANSACTION, DELETE_TRANSACTION, TRANSACTIONS } from '../api/operations'
import DetalleMovimiento from '../components/DetalleMovimiento'
import MensajeError from '../components/MensajeError'
import Panel from '../components/Panel'
import Spinner from '../components/Spinner'
import { useGql } from '../hooks/useGql'
import { BOTON, BOTON_PELIGRO, INPUT } from '../lib/estilos'
import { ETIQUETA_TIPO, formatoFecha, formatoMoneda, MESES } from '../lib/format'
import type { Alcance, Categoria, Movimiento, Periodo, Usuario } from '../types/finis'

const PAGINA = 30

interface MovimientosPageProps {
  periodo: Periodo
  alcance: Alcance
  usuario: Usuario
  categoriaInicial?: string
  alVerImportados: (fecha: string, ownerId: string | undefined) => void
}

function hoyISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function MovimientosPage({ periodo, alcance, usuario, categoriaInicial = '', alVerImportados }: MovimientosPageProps) {
  const [limite, setLimite] = useState(PAGINA)
  const movs = useGql<{ transactions: Movimiento[] }>(TRANSACTIONS, {
    ...periodo,
    ...alcance,
    limit: limite,
  })
  const cats = useGql<{ categories: Categoria[] }>(CATEGORIES)

  const [busqueda, setBusqueda] = useState('')
  const [filtroCategoria, setFiltroCategoria] = useState(categoriaInicial)
  const [origen, setOrigen] = useState('')
  const [seleccion, setSeleccion] = useState<string[]>([])
  const [borrando, setBorrando] = useState(false)
  const [avisoBorrado, setAvisoBorrado] = useState('')
  const [errorBorrado, setErrorBorrado] = useState('')
  const [detalle, setDetalle] = useState<Movimiento | null>(null)
  const listaRef = useRef<HTMLDivElement>(null)
  const [resultadoImportacion, setResultadoImportacion] = useState('')

  // Formulario de registro manual
  const [tipo, setTipo] = useState<'EXPENSE' | 'INCOME'>('EXPENSE')
  const [monto, setMonto] = useState('')
  const [categoriaId, setCategoriaId] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [fecha, setFecha] = useState(hoyISO)
  const [notas, setNotas] = useState('')
  const [paraQuien, setParaQuien] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [errorForm, setErrorForm] = useState('')
  const [aviso, setAviso] = useState('')

  const esPadre = usuario.familyRole === 'PARENT'
  const otros = esPadre
    ? (usuario.family?.members ?? []).filter((m) => m.user.id !== usuario.id && !m.deactivatedAt)
    : []
  const categorias = cats.data?.categories ?? []
  // Para registrar a nombre de otra persona solo sirven las categorías compartidas (globales)
  const categoriasForm = categorias.filter(
    (c) => c.type.toLowerCase() === tipo.toLowerCase() && (!paraQuien || c.isGlobal),
  )

  async function crear(e: React.FormEvent) {
    e.preventDefault()
    setGuardando(true)
    setErrorForm('')
    setAviso('')
    try {
      await gql(CREATE_TRANSACTION, {
        input: {
          amount: monto,
          type: tipo,
          category_id: categoriaId,
          description: descripcion,
          date: fecha,
          notes: notas || null,
          source: 'manual',
          ownerId: paraQuien || null,
        },
      })
      setMonto('')
      setDescripcion('')
      setNotas('')
      setAviso('Movimiento registrado')
      movs.reload()
    } catch (err) {
      setErrorForm((err as Error).message)
    } finally {
      setGuardando(false)
    }
  }

  async function borrar(ids: string[]) {
    if (!ids.length || borrando) return
    const mensaje = ids.length === 1
      ? '¿Eliminar este movimiento?'
      : `¿Eliminar definitivamente los ${ids.length} movimientos seleccionados?`
    if (!window.confirm(mensaje)) return

    setBorrando(true)
    setErrorBorrado('')
    setAvisoBorrado('')
    const eliminados: string[] = []
    let primerError = ''
    for (const id of ids) {
      try {
        const { deleteTransaction } = await gql<{ deleteTransaction: boolean }>(DELETE_TRANSACTION, { id })
        if (!deleteTransaction) throw new Error('No se pudo eliminar el movimiento.')
        eliminados.push(id)
      } catch (err) {
        primerError ||= (err as Error).message
      }
    }

    if (eliminados.length) {
      setSeleccion((prev) => prev.filter((id) => !eliminados.includes(id)))
      setAvisoBorrado(eliminados.length === 1 ? 'Se eliminó 1 movimiento.' : `Se eliminaron ${eliminados.length} movimientos.`)
    }
    const fallidos = ids.length - eliminados.length
    if (fallidos) setErrorBorrado(`No se pudieron eliminar ${fallidos} de ${ids.length}. ${primerError}`)
    movs.reload()
    setBorrando(false)
  }

  const todos = movs.data?.transactions ?? []
  const lista = todos.filter(
    (m) =>
      (!filtroCategoria || m.category?.id === filtroCategoria) &&
      (!origen || m.source === origen) &&
      (m.merchant?.name ?? m.description ?? m.rawDescription ?? '')
        .toLowerCase()
        .includes(busqueda.toLowerCase()),
  )

  const propios = lista.filter((m) => m.owner.id === usuario.id)
  const marcados = propios.filter((m) => seleccion.includes(m.id)).map((m) => m.id)

  return (
    <div className="space-y-4">
      <ImportarEstadoCuenta categorias={categorias} usuario={usuario} alCrearCategoria={cats.reload} alImportar={({ created, occurredAt, ownerId }) => {
        setBusqueda('')
        setFiltroCategoria('')
        setOrigen('')
        setSeleccion([])
        setLimite(PAGINA)
        setResultadoImportacion(`Movimientos importados: ${created}. La lista muestra el mes del movimiento más reciente.`)
        alVerImportados(occurredAt, ownerId)
        movs.reload()
        requestAnimationFrame(() => {
          listaRef.current?.focus({ preventScroll: true })
          listaRef.current?.scrollIntoView({ block: 'start' })
        })
      }} />

      <Panel titulo="Registrar movimiento">
        <form onSubmit={crear} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex gap-2 sm:col-span-2">
            {(['EXPENSE', 'INCOME'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTipo(t)
                  setCategoriaId('')
                }}
                aria-pressed={tipo === t}
                className="finis-choice flex-1"
              >
                {ETIQUETA_TIPO[t]}
              </button>
            ))}
          </div>
          {otros.length > 0 && (
            <select
              className={`${INPUT} sm:col-span-2`}
              value={paraQuien}
              onChange={(e) => {
                setParaQuien(e.target.value)
                setCategoriaId('')
              }}
            >
              <option value="">¿Para quién? Yo</option>
              {otros.map((m) => (
                <option key={m.user.id} value={m.user.id}>
                  {m.user.name}
                </option>
              ))}
            </select>
          )}
          <input
            className={INPUT}
            placeholder="Monto"
            inputMode="decimal"
            pattern="[0-9]+(\.[0-9]{1,2})?"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            required
          />
          <input
            className={INPUT}
            type="date"
            value={fecha}
            max={hoyISO()}
            onChange={(e) => setFecha(e.target.value)}
            required
          />
          <select
            className={INPUT}
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            required
          >
            <option value="">Categoría...</option>
            {categoriasForm.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.isGlobal ? ' (global)' : ''}
              </option>
            ))}
          </select>
          <input
            className={INPUT}
            placeholder="¿Dónde fue?"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            required
          />
          <input
            className={`${INPUT} sm:col-span-2`}
            placeholder="Notas (opcional)"
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
          />
          {categoriasForm.length === 0 && !cats.loading && (
            <p className="text-xs text-slate-500 sm:col-span-2">
              No hay categorías de {ETIQUETA_TIPO[tipo].toLowerCase()} disponibles. Crea una en
              la sección Categorías.
            </p>
          )}
          <button type="submit" disabled={guardando} className={`${BOTON} sm:col-span-2`}>
            {guardando ? 'Guardando...' : 'Registrar'}
          </button>
        </form>
        {errorForm && (
          <div className="mt-3">
            <MensajeError mensaje={errorForm} />
          </div>
        )}
        {aviso && <p className="mt-3 text-sm text-emerald-600">{aviso}</p>}
      </Panel>

      <div ref={listaRef} tabIndex={-1} className="scroll-mt-20">
        <Panel titulo={`Movimientos de ${MESES[periodo.month - 1]} de ${periodo.year}`}>
          {resultadoImportacion && <p role="status" className="mb-3 text-sm">{resultadoImportacion}</p>}
          <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="search"
              className={INPUT}
              placeholder="Buscar por descripción..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            <select
              className={INPUT}
              value={filtroCategoria}
              onChange={(e) => setFiltroCategoria(e.target.value)}
            >
              <option value="">Todas las categorías</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-3">
            <select className={`${INPUT} !w-auto`} aria-label="Origen del movimiento" value={origen}
              onChange={(e) => setOrigen(e.target.value)}>
              <option value="">Todos los orígenes</option>
              <option value="statement">Estado de cuenta</option>
              <option value="manual">Registro manual</option>
              <option value="notification">Notificación bancaria</option>
            </select>
            {propios.length > 0 && (
              <button type="button" className="finis-choice" disabled={borrando}
                onClick={() => setSeleccion(marcados.length === propios.length ? [] : propios.map((m) => m.id))}>
                {marcados.length === propios.length ? 'Quitar selección' : 'Seleccionar mis movimientos visibles'}
              </button>
            )}
            {marcados.length > 0 && (
              <button type="button" className={BOTON_PELIGRO} disabled={borrando}
                onClick={() => void borrar(marcados)}>
                {borrando ? 'Eliminando…' : `Eliminar seleccionados (${marcados.length})`}
              </button>
            )}
          </div>
          {avisoBorrado && <p className="mb-3 text-sm" role="status">{avisoBorrado}</p>}
          {errorBorrado && <MensajeError mensaje={errorBorrado} />}

          {movs.loading ? (
            <Spinner />
          ) : movs.error ? (
            <MensajeError mensaje={movs.error} onReintentar={movs.reload} />
          ) : lista.length === 0 ? (
            <EstadoVacio
              icono="⇄"
              titulo={busqueda || filtroCategoria || origen ? 'No encontramos coincidencias' : 'Este mes aún no tiene movimientos'}
              detalle={busqueda || filtroCategoria || origen
                ? 'Prueba con otra descripción o quita los filtros.'
                : 'Registra un ingreso o un gasto en el formulario de arriba.'}
            >
              {(busqueda || filtroCategoria || origen) && (
                <button type="button" className="finis-inline-action" onClick={() => {
                  setBusqueda('')
                  setFiltroCategoria('')
                  setOrigen('')
                }}>
                  Limpiar filtros
                </button>
              )}
            </EstadoVacio>
          ) : (
            <>
              <ul className="divide-y divide-slate-200 dark:divide-slate-700">
                {lista.map((m) => {
                  const ingreso = m.type === 'INCOME' || m.type === 'REFUND'
                  const propio = m.owner.id === usuario.id
                  return (
                    <li key={m.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      {propio && (
                        <input type="checkbox"
                          aria-label={`Seleccionar ${m.merchant?.name ?? m.description ?? 'movimiento'}`}
                          checked={seleccion.includes(m.id)} disabled={borrando}
                          onChange={(e) => {
                            const checked = e.target.checked
                            setSeleccion((prev) => checked ? [...prev, m.id] : prev.filter((id) => id !== m.id))
                          }} />
                      )}
                      <button
                        type="button"
                        onClick={() => setDetalle(m)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="movement-icon movement-category-icon" aria-hidden="true">{iconoCategoria(m.category?.name)}</span>
                        <p className="truncate font-medium">
                          {m.merchant?.name ?? m.rawDescription ?? m.description ?? 'Sin descripción'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatoFecha(m.occurredAt)} · {m.category?.name ?? 'Sin categoría'} ·{' '}
                          {ETIQUETA_TIPO[m.type]}
                          {m.installment && ` ${m.installment.number}/${m.installment.total}`} ·{' '}
                          {m.owner.name}
                        </p>
                      </button>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-semibold ${ingreso ? 'text-emerald-600' : 'text-red-600'}`}
                        >
                          {ingreso ? '+' : '-'}
                          {formatoMoneda(m.amount)}
                        </span>
                        {propio && (
                          <button type="button" className={BOTON_PELIGRO} disabled={borrando} onClick={() => void borrar([m.id])}>
                            Eliminar
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
              {todos.length === limite && (
                <button
                  type="button"
                  className={`${BOTON} mt-4 w-full`}
                  onClick={() => setLimite((l) => l + PAGINA)}
                >
                  Cargar más
                </button>
              )}
            </>
          )}
        </Panel>
      </div>

      {detalle && (
        <DetalleMovimiento
          movimiento={detalle}
          puedeRenombrar={detalle.owner.id === usuario.id}
          onCerrar={() => setDetalle(null)}
          onRenombrado={movs.reload}
        />
      )}
    </div>
  )
}

export default MovimientosPage
