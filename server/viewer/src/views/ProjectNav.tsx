import { api, usePolled } from '../api'
import { href } from '../router'
import type { StagedBand } from '../types'
import { FindBox, HeaderLink, MomentLabel, NavGroup, OwnerRailCard } from '../ui/Shell'

/** The menu: every page of a project, the one shown marked. */
const PAGES = [
  ['workflow', 'overview'],
  ['process', 'process'],
  ['policies', 'policies'],
  ['workItems', 'work items'],
  ['changes', 'changes'],
  ['complaints', 'complaints'],
] as const

export type StagedIndicator = 'draft' | 'waiting' | null

export const stagedIndicatorOf = (staged: StagedBand | null | undefined): StagedIndicator => {
  if (!staged) return null
  return staged.hand_in !== null && staged.hand_in.decided === null ? 'waiting' : 'draft'
}

const issueNumberOf = (issue: string) => /^#?(\d+)\b/.exec(issue)?.[1] ?? null

export function ProjectNav({
  projectId,
  at,
  version,
  nowHref,
  currentPage,
  staged,
}: {
  projectId: string
  at: string | null
  version?: string
  nowHref: string
  currentPage: 'workflow' | 'process' | 'policies' | 'workItems' | 'workItem' | 'changes' | 'complaints'
  staged?: StagedIndicator
}) {
  const polled = usePolled(
    () => (staged === undefined ? api.workflowPage(projectId, at) : Promise.resolve(null)),
    `nav:${projectId}@${at ?? 'now'}:${staged === undefined ? 'poll' : 'given'}`,
    staged === undefined && !at ? undefined : null,
    staged === undefined ? projectId : null,
  )
  const indicator: StagedIndicator = staged !== undefined ? staged : polled.status === 'ready' && polled.data ? stagedIndicatorOf(polled.data.staged) : null

  const hrefOfWorkItem = async (number: string) => {
    const foundItem = (await api.workItems(projectId, at)).items.find((item) => issueNumberOf(item.issue) === number)
    return foundItem ? href.workItem(projectId, foundItem.work_item_id, at) : null
  }
  return (
    <>
      <FindBox hrefOfWorkItem={hrefOfWorkItem} />
      {at && <MomentLabel at={at} version={version} nowHref={nowHref} />}
      <NavGroup heading="Operation">
        {PAGES.map(([page, label]) => {
          const isProcess = page === 'process'
          const dot = isProcess ? (indicator === 'waiting' ? 'sand' : indicator === 'draft' ? 'bone' : null) : null
          const tip = isProcess && indicator ? (indicator === 'waiting' ? 'Staged workflow hand-in waits for Owner' : 'Workflow change staged') : undefined
          return (
            <HeaderLink key={page} to={href[page](projectId, at)} current={currentPage === page} dot={dot} tip={tip}>
              {label}
            </HeaderLink>
          )
        })}
      </NavGroup>
      {indicator === 'waiting' && currentPage !== 'process' && (
        <OwnerRailCard to={href.process(projectId, at)} title="Waiting on Owner" text="A staged workflow hand-in is ready for your approval." />
      )}
    </>
  )
}
