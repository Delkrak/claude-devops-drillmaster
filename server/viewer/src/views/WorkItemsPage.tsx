import { useState } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { dayAndTime } from '../time'
import { Empty } from '../ui/Empty'
import { ItemList, ItemRow, type StatusFilter } from '../ui/item/List'
import { Loading } from '../ui/Loading'
import { Shell } from '../ui/Shell'
import { Tip } from '../ui/workflow/Tip'
import { hashLabelList } from './labelWords'
import { shortOfMeasure, timesWord, toneOfMeasure } from './measures'
import { projectTokensInWords } from './item/Tokens'
import { ProjectNav } from './ProjectNav'

export function WorkItemsPage({ projectId, at }: { projectId: string; at: string | null }) {
  const loaded = usePolled(() => api.workItems(projectId, at), `${projectId}@${at ?? 'now'}`, at ? null : undefined, projectId)
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()

  return (
    <Shell title="Work items" aside={<ProjectNav projectId={projectId} at={at} nowHref={href.workItems(projectId)} currentPage="workItems" />}>
      <Loading loaded={loaded}>
        {({ measures, items, tokens }) => {
          if (items.length === 0) return <Empty>No work items yet.</Empty>
          const counts = {
            all: items.length,
            active: items.filter((item) => item.status === 'active').length,
            delivered: items.filter((item) => item.status === 'delivered').length,
            abandoned: items.filter((item) => item.status === 'abandoned').length,
          }
          const visible = items.filter((item) => {
            if (filter !== 'all' && item.status !== filter) return false
            if (!needle) return true
            return [item.issue, item.key ?? '', item.title, item.work_item_id, item.kind ?? '', hashLabelList(item.kind) ?? '', item.summary, item.at_step ?? ''].some((field) => field.toLowerCase().includes(needle))
          })
          return (
            <>
            <p data-testid="project-tokens" style={{ margin: '0 0 8px', fontSize: '13px' }}>
              {projectTokensInWords(tokens)}
            </p>
            <ItemList
              label="work items"
              filter={filter}
              onFilter={setFilter}
              query={query}
              onQuery={setQuery}
              counts={counts}
              emptyText={visible.length === 0 ? 'No matching work items.' : undefined}
            >
              {visible.map((item) => (
                <ItemRow
                  key={item.work_item_id}
                  itemHref={href.workItem(projectId, item.work_item_id, at)}
                  itemKey={item.key}
                  title={item.title}
                  labels={hashLabelList(item.kind)}
                  summary={item.summary}
                  where={item.status === 'delivered' ? 'delivered' : item.status === 'abandoned' ? (item.at_step ? `abandoned at ${item.at_step}` : 'abandoned') : item.stopped_at ? `stopped at ${item.stopped_at}` : item.at_step ? `at ${item.at_step}` : `started ${dayAndTime(item.started_at)}`}
                  delivered={item.status === 'delivered'}
                  abandoned={item.status === 'abandoned'}
                  pills={item.marks.map((mark) => ({
                    measure: mark.measure,
                    short: shortOfMeasure(measures, mark.measure),
                    count: mark.count,
                    tone: toneOfMeasure(measures, mark.measure),
                    tip: `${mark.measure} ${timesWord(mark.count)}`,
                  }))}
                />
              ))}
            </ItemList>
            </>
          )
        }}
      </Loading>
      <Tip />
    </Shell>
  )
}
