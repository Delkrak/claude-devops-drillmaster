import { api } from '../api'
import { href } from '../router'
import { FindBox, HeaderLink, MomentLabel } from '../ui/Shell'

/** The menu: every page of a project, the one shown marked. */
const PAGES = [
  ['workflow', 'workflow'],
  ['process', 'process'],
  ['workItems', 'work items'],
  ['changes', 'changes'],
  ['complaints', 'complaints'],
] as const

const issueNumberOf = (issue: string) => /^#?(\d+)\b/.exec(issue)?.[1] ?? null

export function ProjectNav({ projectId, at, version, nowHref, currentPage }: { projectId: string; at: string | null; version?: string; nowHref: string; currentPage: 'workflow' | 'process' | 'workItems' | 'workItem' | 'changes' | 'complaints' }) {
  const hrefOfWorkItem = async (number: string) => {
    const foundItem = (await api.workItems(projectId, at)).items.find((item) => issueNumberOf(item.issue) === number)
    return foundItem ? href.workItem(projectId, foundItem.work_item_id, at) : null
  }
  return (
    <>
      {at && <MomentLabel at={at} version={version} nowHref={nowHref} />}
      <nav aria-label="pages" style={{ display: 'contents' }}>
        {PAGES.map(([page, label]) => (
          <HeaderLink key={page} to={href[page](projectId, at)} current={currentPage === page}>
            {label}
          </HeaderLink>
        ))}
      </nav>
      <FindBox hrefOfWorkItem={hrefOfWorkItem} />
    </>
  )
}
