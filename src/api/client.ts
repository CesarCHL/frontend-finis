const API_URL: string =
  import.meta.env.VITE_API_URL ?? 'https://finis-api.onrender.com/graphql'

const TOKENS_KEY = 'finis.tokens'
export const EVENTO_SESION_EXPIRADA = 'finis:sesion-expirada'

export interface Tokens {
  accessToken: string
  refreshToken: string
}

export class ApiError extends Error {
  code?: string
  constructor(message: string, code?: string) {
    super(message)
    this.code = code
  }
}

export function getTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(TOKENS_KEY)
    return raw ? (JSON.parse(raw) as Tokens) : null
  } catch {
    return null
  }
}

export function saveTokens(tokens: Tokens | null) {
  try {
    if (tokens) localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens))
    else localStorage.removeItem(TOKENS_KEY)
  } catch {
    // localStorage no disponible: la sesión dura solo mientras la pestaña esté abierta
  }
}

interface GraphQLResponse<T> {
  data?: T
  errors?: { message: string; extensions?: { code?: string } }[]
}

async function post<T>(
  query: string,
  variables: Record<string, unknown> | undefined,
  token?: string,
): Promise<GraphQLResponse<T>> {
  let res: Response
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ query, variables }),
    })
  } catch {
    throw new ApiError('No se pudo conectar con el servidor.', 'NETWORK')
  }
  if (!res.ok) throw new ApiError(`Error del servidor (${res.status}).`, 'HTTP')
  return (await res.json()) as GraphQLResponse<T>
}

function primerError(res: GraphQLResponse<unknown>): ApiError | null {
  const e = res.errors?.[0]
  return e ? new ApiError(e.message, e.extensions?.code) : null
}

const REFRESH = /* GraphQL */ `
  mutation Refresh($t: String!) {
    refreshToken(refreshToken: $t) {
      accessToken
      refreshToken
    }
  }
`

async function renovarTokens(): Promise<Tokens | null> {
  const actuales = getTokens()
  if (!actuales) return null
  try {
    const res = await post<{ refreshToken: Tokens }>(REFRESH, {
      t: actuales.refreshToken,
    })
    if (res.errors || !res.data) return null
    const nuevos = {
      accessToken: res.data.refreshToken.accessToken,
      refreshToken: res.data.refreshToken.refreshToken,
    }
    saveTokens(nuevos)
    return nuevos
  } catch {
    return null
  }
}

/** Ejecuta una operación GraphQL; si el access token venció, lo renueva una vez y reintenta. */
export async function gql<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  let res = await post<T>(query, variables, getTokens()?.accessToken)
  let error = primerError(res)

  if (error?.code === 'UNAUTHENTICATED' && getTokens()) {
    const nuevos = await renovarTokens()
    if (nuevos) {
      res = await post<T>(query, variables, nuevos.accessToken)
      error = primerError(res)
    } else {
      saveTokens(null)
      window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA))
    }
  }

  if (error) throw error
  if (!res.data) throw new ApiError('Respuesta vacía del servidor.')
  return res.data
}

/** Envía el PDF como multipart con la misma sesión que usa GraphQL. */
export async function subirEstadoCuenta(file: File, password: string): Promise<string> {
  const url = new URL(API_URL, window.location.origin)
  url.pathname = url.pathname.replace(/\/graphql\/?$/, '/imports')
  url.search = ''
  url.hash = ''

  const body = new FormData()
  body.set('file', file)
  if (password) body.set('password', password)

  async function enviar(token?: string) {
    try {
      return await fetch(url, {
        method: 'POST',
        body,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
    } catch {
      throw new ApiError('No se pudo conectar con el servidor.', 'NETWORK')
    }
  }

  let respuesta = await enviar(getTokens()?.accessToken)
  if (respuesta.status === 401) {
    const tokens = await renovarTokens()
    if (!tokens) {
      saveTokens(null)
      window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA))
      throw new ApiError('La sesión expiró.', 'UNAUTHENTICATED')
    }
    respuesta = await enviar(tokens.accessToken)
  }
  if (respuesta.status === 404) {
    throw new ApiError('Esta versión del servidor todavía no admite importar estados de cuenta.', 'HTTP')
  }

  const data = await respuesta.json().catch(() => null) as { importId?: string; error?: string } | null
  if (respuesta.status === 202 && data?.importId) return data.importId
  const mensajes: Record<string, string> = {
    NOT_PDF: 'Selecciona un archivo PDF válido.',
    TOO_LARGE: 'El PDF debe pesar como máximo 3 MB.',
    RATE_LIMITED: 'Has subido varios archivos. Espera unos minutos e inténtalo de nuevo.',
  }
  throw new ApiError(mensajes[data?.error ?? ''] ?? `No se pudo enviar el PDF (${respuesta.status}).`, data?.error)
}
