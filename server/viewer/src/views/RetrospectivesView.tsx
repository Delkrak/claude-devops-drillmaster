import * as stylex from '@stylexjs/stylex'
import { useState } from 'react'
import { href } from '../router'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import { dayAndTime } from '../time'
import type { RetroFindingItem, RetrospectiveView } from '../types'
import { Empty } from '../ui/Empty'
import { InlineMarkdown, Markdown } from '../ui/Markdown'

const styles = stylex.create({
  stack: {
    display: 'grid',
    rowGap: space.lg,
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
    width: '100%',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.md,
    paddingBlock: space.md,
    paddingInline: space.xl,
    backgroundColor: { default: colors.surfaceBand, ':hover': colors.surfaceHover },
    borderWidth: 0,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
    color: colors.line,
    fontFamily: font.sans,
    textAlign: 'start',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '-2px',
  },
  retroId: {
    fontFamily: font.mono,
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    color: colors.line,
  },
  date: {
    fontFamily: font.mono,
    fontSize: font.sizeXs,
    color: colors.dim,
    fontVariantNumeric: 'tabular-nums',
  },
  badges: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '6px',
    marginLeft: 'auto',
  },
  itemChip: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    color: { default: colors.line, ':hover': colors.accent },
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.accent },
    borderRadius: '10px',
    paddingInline: '7px',
    paddingBlock: '1px',
    textDecoration: 'none',
  },
  versionChip: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    color: colors.helped,
    backgroundColor: colors.helpedSoft,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.helped,
    borderRadius: '10px',
    paddingInline: '7px',
    paddingBlock: '1px',
    textDecoration: 'none',
  },
  chevron: {
    display: 'inline-flex',
    color: colors.dim,
  },
  chevronSvg: {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.8px',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  chevronOpen: {
    transform: 'rotate(90deg)',
  },
  body: {
    paddingBlock: space.lg,
    paddingInline: space.xl,
    display: 'grid',
    rowGap: space.lg,
  },
  toggles: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.xs,
  },
  toggle: {
    paddingBlock: '4px',
    paddingInline: space.md,
    borderRadius: '14px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.accent },
    backgroundColor: colors.ground,
    color: { default: colors.line, ':hover': colors.accent },
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  toggleActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
    color: colors.accent,
  },
  section: {
    display: 'grid',
    rowGap: space.md,
  },
  box: {
    display: 'grid',
    rowGap: '6px',
    backgroundColor: colors.ground,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    paddingBlock: space.md,
    paddingInline: space.lg,
  },
  label: {
    margin: 0,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: colors.dim,
  },
  labelSand: {
    color: colors.sand,
  },
  list: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    display: 'grid',
    rowGap: space.md,
  },
  finding: {
    display: 'grid',
    rowGap: '6px',
    backgroundColor: colors.ground,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    paddingBlock: space.md,
    paddingInline: space.lg,
  },
  refs: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
  },
  refLink: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.accent },
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.accent },
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
    textDecoration: 'none',
  },
  proposalTop: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  proposalTitle: {
    fontWeight: font.weightHeavy,
    fontSize: '14.5px',
    color: colors.line,
  },
  statusBadge: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    color: colors.dim,
    backgroundColor: colors.surface,
  },
  statusApplied: {
    color: colors.helped,
    borderColor: colors.helped,
    backgroundColor: colors.helpedSoft,
  },
  statusOpen: {
    color: colors.sand,
    borderColor: colors.sand,
    backgroundColor: colors.sandSoft,
  },
})

function normalizeFinding(item: RetroFindingItem | string): RetroFindingItem {
  return typeof item === 'string' ? { text: item, refs: [] } : item
}

function RetroCard({
  retro,
  projectId,
  issueById,
  defaultOpen,
}: {
  retro: RetrospectiveView
  projectId: string
  issueById: ReadonlyMap<string, string>
  defaultOpen: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const keep = (retro.findings.keep ?? []).map(normalizeFinding)
  const improve = (retro.findings.improve ?? []).map(normalizeFinding)
  const hasNarrative = Boolean(retro.findings.opening || retro.findings.should || retro.findings.did || retro.findings.why)

  const [showSummary, setShowSummary] = useState(true)
  const [showKeep, setShowKeep] = useState(false)
  const [showImprove, setShowImprove] = useState(true)
  const [showProposals, setShowProposals] = useState(retro.proposals.length > 0 && !hasNarrative)
  const [showDecisions, setShowDecisions] = useState(false)

  return (
    <article data-testid="retro-card" {...stylex.props(styles.card)}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} {...stylex.props(styles.head)}>
        <span {...stylex.props(styles.retroId)}>{retro.retro_id}</span>
        <span {...stylex.props(styles.date)}>{dayAndTime(retro.at)}</span>
        <span {...stylex.props(styles.badges)} onClick={(e) => e.stopPropagation()}>
          {retro.work_items.map((id) => (
            <a key={id} href={href.workItem(projectId, id)} {...stylex.props(styles.itemChip)}>
              {issueById.get(id) ?? id}
            </a>
          ))}
          {retro.applied.map((app) => (
            <a key={app.version} href={href.process(projectId, app.at)} {...stylex.props(styles.versionChip)}>
              → v{app.version}
            </a>
          ))}
        </span>
        <span aria-hidden {...stylex.props(styles.chevron)}>
          <svg width="14" height="14" viewBox="0 0 14 14" {...stylex.props(styles.chevronSvg, open && styles.chevronOpen)}>
            <path d="M5 3.5 L9 7 L5 10.5" />
          </svg>
        </span>
      </button>

      {open && (
        <div {...stylex.props(styles.body)}>
          <div {...stylex.props(styles.toggles)}>
            {hasNarrative && (
              <button type="button" aria-pressed={showSummary} onClick={() => setShowSummary((v) => !v)} {...stylex.props(styles.toggle, showSummary && styles.toggleActive)}>
                summary
              </button>
            )}
            {improve.length > 0 && (
              <button type="button" aria-pressed={showImprove} onClick={() => setShowImprove((v) => !v)} {...stylex.props(styles.toggle, showImprove && styles.toggleActive)}>
                improve · {improve.length} ›
              </button>
            )}
            {keep.length > 0 && (
              <button type="button" aria-pressed={showKeep} onClick={() => setShowKeep((v) => !v)} {...stylex.props(styles.toggle, showKeep && styles.toggleActive)}>
                keep · {keep.length} ›
              </button>
            )}
            {retro.proposals.length > 0 && (
              <button type="button" aria-pressed={showProposals} onClick={() => setShowProposals((v) => !v)} {...stylex.props(styles.toggle, showProposals && styles.toggleActive)}>
                proposals · {retro.proposals.length} ›
              </button>
            )}
            {retro.decisions.length > 0 && (
              <button type="button" aria-pressed={showDecisions} onClick={() => setShowDecisions((v) => !v)} {...stylex.props(styles.toggle, showDecisions && styles.toggleActive)}>
                decisions · {retro.decisions.length} ›
              </button>
            )}
          </div>

          {hasNarrative && showSummary && (
            <div {...stylex.props(styles.section)}>
              {retro.findings.opening && (
                <div {...stylex.props(styles.box)}>
                  <p {...stylex.props(styles.label)}>Retrospective opening</p>
                  <Markdown text={retro.findings.opening} fullWidth />
                </div>
              )}
              {retro.findings.should && (
                <div {...stylex.props(styles.box)}>
                  <p {...stylex.props(styles.label)}>What should have happened</p>
                  <Markdown text={retro.findings.should} fullWidth />
                </div>
              )}
              {retro.findings.did && (
                <div {...stylex.props(styles.box)}>
                  <p {...stylex.props(styles.label)}>What actually happened</p>
                  <Markdown text={retro.findings.did} fullWidth />
                </div>
              )}
              {retro.findings.why && (
                <div {...stylex.props(styles.box)}>
                  <p {...stylex.props(styles.label)}>Why</p>
                  <Markdown text={retro.findings.why} fullWidth />
                </div>
              )}
            </div>
          )}

          {improve.length > 0 && showImprove && (
            <div {...stylex.props(styles.section)}>
              <p {...stylex.props(styles.label, styles.labelSand)}>Improve</p>
              <ul {...stylex.props(styles.list)}>
                {improve.map((item, idx) => (
                  <li key={idx} {...stylex.props(styles.finding)}>
                    <Markdown text={item.text} fullWidth />
                    {item.refs.length > 0 && (
                      <div {...stylex.props(styles.refs)}>
                        {item.refs.map((ref, refIdx) =>
                          ref.guid && ref.ref.startsWith('step ') ? (
                            <a key={refIdx} href={href.process(projectId, null, ref.guid)} {...stylex.props(styles.refLink)}>
                              {ref.ref} ›
                            </a>
                          ) : (
                            <span key={refIdx} {...stylex.props(styles.refLink)}>
                              {ref.ref}
                            </span>
                          ),
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {keep.length > 0 && showKeep && (
            <div {...stylex.props(styles.section)}>
              <p {...stylex.props(styles.label)}>Keep</p>
              <ul {...stylex.props(styles.list)}>
                {keep.map((item, idx) => (
                  <li key={idx} {...stylex.props(styles.finding)}>
                    <Markdown text={item.text} fullWidth />
                    {item.refs.length > 0 && (
                      <div {...stylex.props(styles.refs)}>
                        {item.refs.map((ref, refIdx) =>
                          ref.guid && ref.ref.startsWith('step ') ? (
                            <a key={refIdx} href={href.process(projectId, null, ref.guid)} {...stylex.props(styles.refLink)}>
                              {ref.ref} ›
                            </a>
                          ) : (
                            <span key={refIdx} {...stylex.props(styles.refLink)}>
                              {ref.ref}
                            </span>
                          ),
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {retro.proposals.length > 0 && showProposals && (
            <div {...stylex.props(styles.section)}>
              <p {...stylex.props(styles.label)}>Proposals</p>
              <ul {...stylex.props(styles.list)}>
                {retro.proposals.map((proposal) => (
                  <li key={proposal.id} {...stylex.props(styles.finding)}>
                    <div {...stylex.props(styles.proposalTop)}>
                      <span {...stylex.props(styles.proposalTitle)}>
                        #{proposal.id} <InlineMarkdown text={proposal.change} />
                      </span>
                      <span
                        {...stylex.props(
                          styles.statusBadge,
                          proposal.status === 'applied' && styles.statusApplied,
                          proposal.status === 'open' && styles.statusOpen,
                        )}
                      >
                        {proposal.status}
                      </span>
                    </div>
                    {proposal.purpose && <Markdown text={proposal.purpose} fullWidth />}
                    {proposal.hypothesis && <Markdown text={proposal.hypothesis} dim fullWidth />}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {retro.decisions.length > 0 && showDecisions && (
            <div {...stylex.props(styles.section)}>
              <p {...stylex.props(styles.label)}>Owner decisions</p>
              <ul {...stylex.props(styles.list)}>
                {retro.decisions.map((decision, idx) => (
                  <li key={idx} {...stylex.props(styles.finding)}>
                    <p {...stylex.props(styles.label)}>{dayAndTime(decision.at)}</p>
                    <Markdown text={decision.prompt} fullWidth />
                    {decision.comment && <Markdown text={decision.comment} dim fullWidth />}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </article>
  )
}

export function RetrospectivesView({
  projectId,
  retrospectives,
  workItems,
}: {
  projectId: string
  retrospectives: readonly RetrospectiveView[]
  workItems: readonly { work_item_id: string; issue: string }[]
}) {
  if (retrospectives.length === 0) return <Empty>No retrospectives have been run yet.</Empty>
  const issueById = new Map(workItems.map((item) => [item.work_item_id, item.issue]))
  return (
    <div data-testid="retrospectives-list" {...stylex.props(styles.stack)}>
      {retrospectives.map((retro, index) => (
        <RetroCard key={retro.retro_id} retro={retro} projectId={projectId} issueById={issueById} defaultOpen={index === 0} />
      ))}
    </div>
  )
}
