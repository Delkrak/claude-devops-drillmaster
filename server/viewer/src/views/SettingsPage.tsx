// Read-only Settings page for a project: surfaces project-level configuration
// (work item key format, and future read-only settings like agent artifact extraction).

import * as stylex from '@stylexjs/stylex'
import { api, usePolled } from '../api'
import { href } from '../router'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import { Loading } from '../ui/Loading'
import { Shell } from '../ui/Shell'
import { Tip } from '../ui/workflow/Tip'
import { BUILT_IN_KEYS, keyPatternMark } from './keys'
import { ProjectNav, stagedIndicatorOf } from './ProjectNav'

const styles = stylex.create({
  page: {
    maxWidth: shape.pipelineWidth,
    marginInline: 'auto',
    paddingInline: space.xxl,
    paddingBlock: space.xl,
    display: 'grid',
    rowGap: space.xl,
    alignContent: 'start',
    fontFamily: font.sans,
    color: colors.line,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    overflow: 'hidden',
  },
  head: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingBlock: space.sm,
    paddingInline: space.lg,
    minHeight: '40px',
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  heading: {
    margin: 0,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  readOnlyTag: {
    fontFamily: font.mono,
    fontSize: '10.5px',
    fontWeight: font.weightBold,
    color: colors.dim,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
  },
  rows: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '210px minmax(0, 1fr)',
    columnGap: space.xl,
    rowGap: space.xs,
    alignItems: 'start',
    paddingBlock: space.md,
    paddingInline: space.lg,
  },
  label: {
    margin: 0,
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    color: colors.line,
    lineHeight: 1.45,
  },
  valueCol: {
    display: 'grid',
    rowGap: '4px',
    minWidth: 0,
  },
  valueLine: {
    margin: 0,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
    fontSize: font.sizeSm,
    fontWeight: font.weightBold,
    color: colors.line,
    lineHeight: 1.45,
  },
  desc: {
    margin: 0,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    color: colors.dim,
    lineHeight: 1.45,
  },
  code: {
    fontFamily: font.mono,
    fontSize: '12px',
    fontWeight: font.weightBold,
    color: colors.line,
    backgroundColor: colors.codeGround,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '2px',
  },
  stagedNote: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: colors.line,
    backgroundColor: colors.diffChangedTint,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.diffChangedBorder,
    borderRadius: '4px',
    paddingInline: '7px',
    paddingBlock: '2px',
    width: 'fit-content',
  },
})

export function SettingsPage({ projectId, at }: { projectId: string; at: string | null }) {
  const loaded = usePolled(() => api.workflowPage(projectId, at), `settings:${projectId}@${at ?? 'now'}`, at ? null : undefined, projectId)
  const version = loaded.status === 'ready' ? loaded.data.workflow_version : undefined
  const staged = loaded.status === 'ready' ? stagedIndicatorOf(loaded.data.staged) : null

  return (
    <Shell title="Settings" version={version} aside={<ProjectNav projectId={projectId} at={at} version={version} nowHref={href.settings(projectId)} currentPage="settings" staged={staged} />}>
      <Loading loaded={loaded}>
        {(page) => {
          const stagedKeyMark = page.after ? keyPatternMark(page.key_pattern, page.after.key_pattern) : null
          return (
            <div {...stylex.props(styles.page)} data-testid="settings-page">
              <section aria-label="Project settings" data-testid="settings-card" {...stylex.props(styles.card)}>
                <header {...stylex.props(styles.head)}>
                  <h2 {...stylex.props(styles.heading)}>Settings</h2>
                  <span {...stylex.props(styles.readOnlyTag)}>read-only</span>
                </header>
                <ol {...stylex.props(styles.rows)}>
                  <li {...stylex.props(styles.row)} data-testid="key-format">
                    <p {...stylex.props(styles.label)}>Work item keys</p>
                    <div {...stylex.props(styles.valueCol)}>
                      {page.key_pattern === null ? (
                        <>
                          <p {...stylex.props(styles.valueLine)}>Built-in formats</p>
                          <p {...stylex.props(styles.desc)}>Accepts {BUILT_IN_KEYS}.</p>
                        </>
                      ) : (
                        <>
                          <p {...stylex.props(styles.valueLine)}>
                            <code {...stylex.props(styles.code)}>{page.key_pattern}</code>
                          </p>
                          <p {...stylex.props(styles.desc)}>New work item keys must match this custom pattern.</p>
                        </>
                      )}
                      {stagedKeyMark && page.after && (
                        <span {...stylex.props(styles.stagedNote)} data-testid="key-format-mark">
                          staged ({stagedKeyMark}): {page.after.key_pattern ?? 'built-in formats'}
                        </span>
                      )}
                    </div>
                  </li>
                </ol>
              </section>
            </div>
          )
        }}
      </Loading>
      <Tip />
    </Shell>
  )
}
