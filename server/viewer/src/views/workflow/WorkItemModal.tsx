import * as stylex from '@stylexjs/stylex'
import { useEffect, useState } from 'react'
import { api, usePolled } from '../../api'
import { href } from '../../router'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { StepProcess, WorkflowPageStage } from '../../types'
import { Loading } from '../../ui/Loading'
import { Markdown } from '../../ui/Markdown'
import { DeeperButton } from '../../ui/item/route'
import { hashLabelList } from '../labelWords'
import { ItemLabels } from '../item/Labels'
import { Route, type OpenedDepths } from '../item/Route'
import type { DetailDepth } from '../item/StepDetail'
import { WorkItemTimelineModal } from '../item/TimelineModal'
import { ItemState } from '../WorkItemPage'

const styles = stylex.create({
  backdrop: {
    position: 'fixed',
    inset: 0,
    zIndex: 30,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
    backgroundColor: 'rgba(23, 26, 24, 0.38)',
  },
  dialog: {
    width: '100%',
    maxWidth: '920px',
    maxHeight: '88vh',
    display: 'grid',
    gridTemplateRows: 'auto minmax(0, 1fr) auto',
    backgroundColor: colors.ground,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusLg,
    boxShadow: '0 18px 48px rgba(23, 26, 24, 0.22)',
    overflow: 'hidden',
    fontFamily: font.sans,
    color: colors.line,
  },
  head: {
    display: 'grid',
    rowGap: space.md,
    paddingBlock: space.lg,
    paddingInline: space.xl,
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  headTop: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
  },
  issue: {
    margin: 0,
    fontSize: '22px',
    fontWeight: font.weightHeavy,
    lineHeight: 1.15,
    color: colors.line,
  },
  kind: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: colors.dim,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '2px',
  },
  state: {
    marginLeft: 'auto',
    fontSize: font.sizeSm,
    color: colors.dim,
  },
  close: {
    width: '28px',
    height: '28px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '14px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.dim },
    backgroundColor: colors.surface,
    color: { default: colors.dim, ':hover': colors.line },
    fontFamily: font.sans,
    fontSize: '16px',
    lineHeight: 1,
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  description: {
    paddingTop: space.md,
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
    fontSize: '14.5px',
    color: colors.line,
    lineHeight: 1.6,
    maxWidth: '68ch',
  },
  body: {
    overflowY: 'auto',
    padding: space.lg,
  },
  foot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingBlock: space.md,
    paddingInline: space.xl,
    backgroundColor: colors.surfaceBand,
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
  },
  footHint: {
    fontSize: font.sizeXs,
    color: colors.dim,
  },
  footActions: {
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
  },
  pageLink: {
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.line, ':hover': colors.accent },
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.accent },
    borderRadius: '14px',
    paddingBlock: '4px',
    paddingInline: space.md,
    textDecoration: 'none',
    whiteSpace: 'nowrap',
  },
})

/** Popup modal displaying a work item's full interactive route right from the Workflow page. */
export function WorkItemModal({
  projectId,
  workItemId,
  at,
  stepProcesses,
  workflowStages,
  onClose,
}: {
  projectId: string
  workItemId: string
  at: string | null
  stepProcesses?: ReadonlyMap<string, StepProcess>
  workflowStages?: ReadonlyMap<string, WorkflowPageStage>
  onClose: () => void
}) {
  const loaded = usePolled(() => api.workItemPage(projectId, workItemId, at), `${projectId}/${workItemId}@${at ?? 'now'}`, at ? null : undefined, projectId)
  const [opened, setOpened] = useState<OpenedDepths>(new Map())
  const [timelineOpen, setTimelineOpen] = useState(false)

  useEffect(() => {
    setOpened(new Map())
    setTimelineOpen(false)
  }, [workItemId])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const onOpen = (key: string, depth: DetailDepth | null) =>
    setOpened((current) => {
      if (depth === null) {
        const next = new Map(current)
        next.delete(key)
        return next
      }
      return new Map([[key, depth]])
    })

  const page = loaded.status === 'ready' ? loaded.data : null
  const itemHref = href.workItem(projectId, workItemId, at)

  return (
    <div {...stylex.props(styles.backdrop)} onClick={onClose} data-testid="work-item-popup-backdrop">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={page ? `Work item ${page.issue}` : 'Work item'}
        data-testid="work-item-popup"
        onClick={(event) => event.stopPropagation()}
        {...stylex.props(styles.dialog)}
      >
        <header {...stylex.props(styles.head)}>
          <div {...stylex.props(styles.headTop)}>
            <h2 {...stylex.props(styles.issue)}>{page ? page.issue : 'Work item'}</h2>
            {page && Object.keys(page.labels).length > 0 ? (
              <ItemLabels labels={page.labels} records={page.label_records} />
            ) : (
              page?.kind && <span {...stylex.props(styles.kind)}>{hashLabelList(page.kind)}</span>
            )}
            {page && (
              <span data-testid="item-state" {...stylex.props(styles.state)}>
                <ItemState page={page} />
              </span>
            )}
            <button type="button" aria-label="close work item popup" onClick={onClose} {...stylex.props(styles.close)}>
              ×
            </button>
          </div>
          {page?.description && (
            <div {...stylex.props(styles.description)}>
              <Markdown text={page.description} />
            </div>
          )}
        </header>

        <div {...stylex.props(styles.body)}>
          <Loading loaded={loaded}>
            {(loadedPage) => (
              <Route
                projectId={projectId}
                page={loadedPage}
                opened={opened}
                onOpen={onOpen}
                processHref={href.process(projectId, at)}
                stepHref={(guid) => href.process(projectId, at, guid)}
                stepProcesses={stepProcesses}
                workflowStages={workflowStages}
              />
            )}
          </Loading>
        </div>

        <footer {...stylex.props(styles.foot)}>
          <span {...stylex.props(styles.footHint)}>Esc to close</span>
          <div {...stylex.props(styles.footActions)}>
            {page && (
              <DeeperButton
                testId="open-timeline-btn"
                tip="See all gathered information in a timeline with approximate token usage"
                active={timelineOpen}
                onOpen={() => setTimelineOpen(true)}
              >
                gathered timeline ›
              </DeeperButton>
            )}
            <a href={itemHref} onClick={onClose} data-testid="work-item-popup-page-link" {...stylex.props(styles.pageLink)}>
              open full page ›
            </a>
          </div>
        </footer>
      </section>
      {page && timelineOpen && <WorkItemTimelineModal projectId={projectId} page={page} at={at} onClose={() => setTimelineOpen(false)} />}
    </div>
  )
}
