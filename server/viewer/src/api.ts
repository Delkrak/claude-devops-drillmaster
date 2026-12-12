import { useEffect, useState } from 'react'
import type { ChangeRow, ComponentHistory, DrillmasterPage, ProjectView, WorkflowPage, WorkItemDetailView, WorkItemPage, WorkItemsList } from './types'

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path, { headers: { accept: 'application/json' } })
  const body = (await response.json()) as T & { error?: string }
  if (!response.ok) throw new Error(body.error ?? `${response.status} ${response.statusText}`)
  return body
}

const atQuery = (at: string | null) => (at ? `?at=${encodeURIComponent(at)}` : '')

export const api = {
  served: () => getJson<{ project: string | null }>('/api/served'),
  project: (projectId: string) => getJson<ProjectView>(`/api/projects/${encodeURIComponent(projectId)}`),
  workflowPage: (projectId: string, at: string | null) => getJson<WorkflowPage>(`/api/projects/${encodeURIComponent(projectId)}/workflow${atQuery(at)}`),
  drillmasterPage: (projectId: string, at: string | null) => getJson<DrillmasterPage>(`/api/projects/${encodeURIComponent(projectId)}/drillmaster${atQuery(at)}`),
  changes: (projectId: string, at: string | null) => getJson<ChangeRow[]>(`/api/projects/${encodeURIComponent(projectId)}/changes${atQuery(at)}`),
  workItems: (projectId: string, at: string | null) => getJson<WorkItemsList>(`/api/projects/${encodeURIComponent(projectId)}/work-items${atQuery(at)}`),
  workItemPage: (projectId: string, workItemId: string, at: string | null) => getJson<WorkItemPage>(`/api/projects/${encodeURIComponent(projectId)}/work-items/${encodeURIComponent(workItemId)}${atQuery(at)}`),
  workItemDetail: (projectId: string, workItemId: string) => getJson<WorkItemDetailView>(`/api/projects/${encodeURIComponent(projectId)}/items/${encodeURIComponent(workItemId)}`),
  componentHistory: (projectId: string, guid: string) => getJson<ComponentHistory>(`/api/projects/${encodeURIComponent(projectId)}/history/${encodeURIComponent(guid)}`),
  artifactUrl: (projectId: string, workItemId: string, name: string) =>
    `/api/projects/${encodeURIComponent(projectId)}/items/${encodeURIComponent(workItemId)}/artifacts/${encodeURIComponent(name)}`,
}

export const REFRESH_MS = 4000

export type Loaded<T> = { status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; data: T }

interface StreamChannel {
  source: EventSource
  open: boolean
  onStored: Set<() => void>
  onOpen: Set<() => void>
  onError: Set<() => void>
}

const streams = new Map<string, StreamChannel>()

/** Shares one EventSource per project across all mounted hooks so browser HTTP/1.1 connection slots never exhaust. */
function subscribeProjectStream(projectId: string, handlers: { onStored: () => void; onOpen: () => void; onError: () => void }) {
  if (typeof EventSource === 'undefined') return undefined
  let channel = streams.get(projectId)
  if (!channel) {
    const source = new EventSource(`/api/projects/${encodeURIComponent(projectId)}/stream`)
    channel = { source, open: false, onStored: new Set(), onOpen: new Set(), onError: new Set() }
    const active = channel
    source.onopen = () => {
      active.open = true
      for (const fn of active.onOpen) fn()
    }
    source.onerror = () => {
      active.open = false
      for (const fn of active.onError) fn()
    }
    source.addEventListener('stored', () => {
      for (const fn of active.onStored) fn()
    })
    streams.set(projectId, active)
  }
  channel.onStored.add(handlers.onStored)
  channel.onOpen.add(handlers.onOpen)
  channel.onError.add(handlers.onError)
  if (channel.open) handlers.onOpen()

  return () => {
    channel.onStored.delete(handlers.onStored)
    channel.onOpen.delete(handlers.onOpen)
    channel.onError.delete(handlers.onError)
    if (channel.onStored.size === 0) {
      channel.source.close()
      streams.delete(projectId)
    }
  }
}

/**
 * Loads a page, and loads it again when it changes: at once when the server pushes that an event of
 * `projectId` was stored, or every `refreshMs` while the push stream is down. A null `refreshMs` (a
 * page at a past moment) loads once.
 */
export function usePolled<T>(load: () => Promise<T>, reloadKey: string, refreshMs: number | null = REFRESH_MS, projectId: string | null = null): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ status: 'loading' })
  useEffect(() => {
    let mounted = true
    setState({ status: 'loading' })
    const refresh = () =>
      load()
        .then((data) => mounted && setState({ status: 'ready', data }))
        // A failed refresh keeps what the page showed; only a first load that fails shows the error.
        .catch((error: unknown) => mounted && setState((shownState) => (shownState.status === 'ready' ? shownState : { status: 'error', error: error instanceof Error ? error.message : String(error) })))
    void refresh()
    let pushed = false
    let openedBefore = false
    const unsubscribe =
      refreshMs !== null && projectId !== null
        ? subscribeProjectStream(projectId, {
            onOpen: () => {
              // Anything stored while the stream was down shows now; the first open follows the first load.
              if (openedBefore && !pushed) void refresh()
              openedBefore = true
              pushed = true
            },
            onError: () => {
              pushed = false
            },
            onStored: () => void refresh(),
          })
        : undefined
    const timer = refreshMs === null ? undefined : setInterval(() => pushed || refresh(), refreshMs)
    return () => {
      mounted = false
      clearInterval(timer)
      unsubscribe?.()
    }
    // `load` changes identity on every render; `reloadKey` says when it really changed.
  }, [reloadKey, refreshMs, projectId])
  return state
}
