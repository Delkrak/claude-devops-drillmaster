import { useEffect, useState } from 'react'

export type Route =
  | { page: 'home' }
  | { page: 'workflow'; projectId: string; at: string | null }
  | { page: 'process'; projectId: string; at: string | null; step: string | null }
  | { page: 'policies'; projectId: string; at: string | null; policy: string | null }
  | { page: 'workItems'; projectId: string; at: string | null }
  | { page: 'changes'; projectId: string; at: string | null }
  | { page: 'complaints'; projectId: string; at: string | null }
  | { page: 'settings'; projectId: string; at: string | null }
  | { page: 'workItem'; projectId: string; workItemId: string; at: string | null }

export function parseRoute(hash: string): Route {
  const [routePath = '', query = ''] = hash.replace(/^#\/?/, '').split('?')
  const [section, projectId, page, workItemId] = routePath.split('/').filter(Boolean).map(decodeURIComponent)
  const params = new URLSearchParams(query)
  const at = params.get('at')
  if (section !== 'p' || !projectId) return { page: 'home' }
  if (page === 'items' && workItemId) return { page: 'workItem', projectId, workItemId, at }
  if (page === 'items') return { page: 'workItems', projectId, at }
  if (page === 'process') return { page: 'process', projectId, at, step: params.get('step') }
  if (page === 'policies') return { page: 'policies', projectId, at, policy: params.get('policy') }
  if (page === 'changes') return { page: 'changes', projectId, at }
  if (page === 'complaints') return { page: 'complaints', projectId, at }
  if (page === 'settings') return { page: 'settings', projectId, at }
  return { page: 'workflow', projectId, at }
}

const buildQuery = (entries: Record<string, string | null | undefined>) => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(entries)) {
    if (value) params.set(key, value)
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

export const href = {
  home: () => '#/',
  workflow: (projectId: string, at?: string | null) => `#/p/${encodeURIComponent(projectId)}/workflow${buildQuery({ at })}`,
  process: (projectId: string, at?: string | null, step?: string | null) => `#/p/${encodeURIComponent(projectId)}/process${buildQuery({ at, step })}`,
  policies: (projectId: string, at?: string | null, policy?: string | null) => `#/p/${encodeURIComponent(projectId)}/policies${buildQuery({ at, policy })}`,
  changes: (projectId: string, at?: string | null) => `#/p/${encodeURIComponent(projectId)}/changes${buildQuery({ at })}`,
  complaints: (projectId: string, at?: string | null) => `#/p/${encodeURIComponent(projectId)}/complaints${buildQuery({ at })}`,
  settings: (projectId: string, at?: string | null) => `#/p/${encodeURIComponent(projectId)}/settings${buildQuery({ at })}`,
  workItems: (projectId: string, at?: string | null) => `#/p/${encodeURIComponent(projectId)}/items${buildQuery({ at })}`,
  workItem: (projectId: string, workItemId: string, at?: string | null) => `#/p/${encodeURIComponent(projectId)}/items/${encodeURIComponent(workItemId)}${buildQuery({ at })}`,
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash))
  useEffect(() => {
    const onHashChange = () => setRoute(parseRoute(window.location.hash))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])
  return route
}
