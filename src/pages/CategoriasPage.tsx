import { useState } from 'react'
import { gql } from '../api/client'
import {
  CATEGORIES,
  CREATE_CATEGORY,
  CREATE_MERCHANT_GROUP,
  DELETE_CATEGORY,
  MERCHANT_GROUPS,
} from '../api/operations'
import MensajeError from '../components/MensajeError'
import Modal from '../components/Modal'
import Panel from '../components/Panel'
import Spinner from '../components/Spinner'
import { useGql } from '../hooks/useGql'
import { BOTON, BOTON_PELIGRO, INPUT } from '../lib/estilos'
import type { Categoria, GrupoComercio } from '../types/finis'

/** Categorías del sistema: el backend no deja borrarlas. */
const DEL_SISTEMA = ['Sin categorizar', 'Intereses y comisiones', 'Efectivo sin detalle']

function CategoriasPage({ esAdmin }: { esAdmin: boolean }) {
  const cats = useGql<{ categories: Categoria[] }>(CATEGORIES)
  const grupos = useGql<{ merchantGroups: GrupoComercio[] }>(MERCHANT_GROUPS)

  const [nombre, setNombre] = useState('')
  const [tipo, setTipo] = useState('expense')
  const [nombreGrupo, setNombreGrupo] = useState('')
  const [error, setError] = useState('')
  const [porEliminar, setPorEliminar] = useState<Categoria | null>(null)
  const [reemplazo, setReemplazo] = useState('')
  const [eliminando, setEliminando] = useState(false)
  const [errorEliminar, setErrorEliminar] = useState('')
  const [aviso, setAviso] = useState('')

  function prepararEliminacion(categoria: Categoria) {
    setReemplazo('')
    setErrorEliminar('')
    setAviso('')
    setPorEliminar(categoria)
  }

  async function eliminarCategoria(e: React.FormEvent) {
    e.preventDefault()
    if (!porEliminar || eliminando) return
    setEliminando(true)
    setErrorEliminar('')
    try {
      const { deleteCategory: r } = await gql<{
        deleteCategory: { movedTransactions: number; deletedBudgets: number }
      }>(DELETE_CATEGORY, {
        id: porEliminar.id,
        replacementCategoryId: reemplazo || null,
      })
      setAviso(
        `Se eliminó «${porEliminar.name}». Movimientos movidos: ${r.movedTransactions}. Presupuestos borrados: ${r.deletedBudgets}.`,
      )
      setPorEliminar(null)
      cats.reload()
    } catch (err) {
      setErrorEliminar((err as Error).message)
    } finally {
      setEliminando(false)
    }
  }

  async function crearCategoria(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await gql(CREATE_CATEGORY, { name: nombre.trim(), type: tipo, isGlobal: false })
      setNombre('')
      cats.reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function crearGrupo(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await gql(CREATE_MERCHANT_GROUP, { name: nombreGrupo.trim() })
      setNombreGrupo('')
      grupos.reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const todas = cats.data?.categories ?? []
  const propias = todas.filter((c) => !c.isGlobal)
  const sistema = todas.filter((c) => c.isGlobal)

  const reemplazos = porEliminar
    ? todas.filter((c) => c.id !== porEliminar.id && c.type.toLowerCase() === porEliminar.type.toLowerCase())
    : []

  const lista = (items: Categoria[], vacio: string, permitirEliminar = false) =>
    items.length === 0 ? (
      <p className="text-sm text-slate-500">{vacio}</p>
    ) : (
      <ul className="flex flex-wrap gap-2">
        {items.map((c) => (
          <li
            key={c.id}
            className="rounded-full bg-slate-100 px-3 py-1 text-sm dark:bg-slate-700"
          >
            {c.name}{' '}
            <span className="text-xs text-slate-500">
              · {c.type.toLowerCase() === 'income' ? 'ingreso' : 'gasto'}
            </span>
            {permitirEliminar && !DEL_SISTEMA.includes(c.name) && (
              <button
                type="button"
                className={`${BOTON_PELIGRO} ml-2`}
                aria-label={`Eliminar ${c.name}`}
                onClick={() => prepararEliminacion(c)}
              >
                Eliminar
              </button>
            )}
          </li>
        ))}
      </ul>
    )

  return (
    <div className="space-y-4">
      {error && <MensajeError mensaje={error} />}
      {aviso && <p role="status" className="finis-panel">{aviso}</p>}

      <Panel titulo="Nueva categoría">
        <form onSubmit={crearCategoria} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            className={INPUT}
            placeholder="Nombre de la categoría"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
          />
          <select className={INPUT} value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="expense">Gasto</option>
            <option value="income">Ingreso</option>
          </select>
          <button type="submit" className={BOTON}>
            Crear categoría
          </button>
        </form>
      </Panel>

      {cats.loading ? (
        <Spinner />
      ) : cats.error ? (
        <MensajeError mensaje={cats.error} onReintentar={cats.reload} />
      ) : (
        <>
          <Panel titulo={`Mis categorías (${propias.length})`}>
            {lista(propias, "Crea tu primera categoría personalizada con el formulario de arriba.", true)}
          </Panel>
          <Panel titulo="Categorías del sistema (solo lectura)">
            {lista(sistema, 'No hay categorías del sistema.', esAdmin)}
          </Panel>
        </>
      )}

      {porEliminar && (
        <Modal
          titulo="Eliminar categoría"
          onCerrar={() => { if (!eliminando) setPorEliminar(null) }}
        >
          <form className="space-y-4" onSubmit={eliminarCategoria}>
            <p>Vas a eliminar <strong>{porEliminar.name}</strong> y sus presupuestos asociados.</p>
            <label className="block text-sm">
              Categoría de reemplazo para los movimientos
              <select className={`${INPUT} mt-1`} value={reemplazo} disabled={eliminando} onChange={(e) => setReemplazo(e.target.value)}>
                <option value="">Sin elegir reemplazo</option>
                {reemplazos.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {porEliminar.type.toLowerCase() === 'income'
                ? 'Si esta categoría tiene ingresos registrados, debes elegir a dónde moverlos.'
                : 'Si dejas el reemplazo sin elegir, los gastos se moverán a «Sin categorizar».'}
            </p>
            {errorEliminar && <MensajeError mensaje={errorEliminar} />}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="finis-choice" disabled={eliminando} onClick={() => setPorEliminar(null)}>
                Cancelar
              </button>
              <button type="submit" className="finis-button" disabled={eliminando}>
                {eliminando ? 'Eliminando…' : 'Eliminar categoría'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <Panel titulo={`Grupos de comercios (${grupos.data?.merchantGroups.length ?? 0})`}>
        <form onSubmit={crearGrupo} className="mb-3 flex gap-3">
          <input
            className={INPUT}
            placeholder="Nombre del grupo (ej. Restaurantes)"
            value={nombreGrupo}
            onChange={(e) => setNombreGrupo(e.target.value)}
            required
          />
          <button type="submit" className={BOTON}>
            Crear
          </button>
        </form>
        {grupos.loading ? (
          <Spinner />
        ) : grupos.error ? (
          <MensajeError mensaje={grupos.error} onReintentar={grupos.reload} />
        ) : (grupos.data?.merchantGroups.length ?? 0) === 0 ? (
          <p className="text-sm text-slate-500">
            Crea grupos como 'Restaurantes', 'Servicios' o 'Suscripciones' para agrupar tus
            establecimientos.
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {grupos.data?.merchantGroups.map((g) => (
              <li key={g.id} className="rounded-full bg-slate-100 px-3 py-1 text-sm dark:bg-slate-700">
                {g.name}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}

export default CategoriasPage
