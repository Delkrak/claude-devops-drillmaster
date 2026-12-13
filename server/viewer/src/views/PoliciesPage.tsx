// The policies page: inspired by ProcessPage — a clean Policies index + per-policy archival cards
// whose rules read cleanly like a document by default, with warm inset foldouts for verification,
// enforcing steps, copy link, and rule history.

import * as stylex from '@stylexjs/stylex'
import { useEffect, useMemo, useState } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import type { WorkflowPage, WorkflowPagePolicy } from '../types'
import { Loading } from '../ui/Loading'
import { Markdown } from '../ui/Markdown'
import { Shell } from '../ui/Shell'
import { ProjectNav, stagedIndicatorOf } from './ProjectNav'
import { StepHistoryModal } from './workflow/StepHistoryModal'

const anchored = `calc(${shape.headerHeight} + 16px)`
const hairline = { borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.rule } as const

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
  version: {
    color: colors.dim,
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    margin: 0,
  },
  indexNav: {
    display: 'grid',
    rowGap: space.sm,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    paddingBlock: space.md,
    paddingInline: space.lg,
  },
  indexHeader: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.md,
  },
  indexHeading: {
    margin: 0,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  filterWrap: {
    marginLeft: 'auto',
    display: 'inline-flex',
    alignItems: 'center',
    gap: space.sm,
  },
  filterInput: {
    width: '210px',
    height: '28px',
    paddingInline: space.md,
    borderRadius: '14px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.panelRule, ':focus-visible': colors.line },
    outline: 'none',
    backgroundColor: 'transparent',
    color: colors.line,
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    '::placeholder': { color: colors.dim },
  },
  filterStatus: {
    margin: 0,
    color: colors.dim,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    fontVariantNumeric: 'tabular-nums',
  },
  clearButton: {
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: 'transparent',
    borderWidth: 0,
    padding: 0,
    cursor: 'pointer',
    textDecoration: 'underline',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
  },
  indexList: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'grid',
    rowGap: '2px',
  },
  indexButton: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr) auto',
    columnGap: space.sm,
    alignItems: 'baseline',
    width: '100%',
    textAlign: 'start',
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
    borderWidth: 0,
    borderRadius: shape.radiusSm,
    paddingBlock: space.xs,
    paddingInline: space.sm,
    color: colors.line,
    fontFamily: font.sans,
    fontSize: font.sizeMd,
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
  },
  indexNum: {
    color: colors.dim,
    fontWeight: font.weightBold,
    fontVariantNumeric: 'tabular-nums',
    fontSize: font.sizeSm,
  },
  indexName: {
    fontWeight: font.weightHeavy,
    color: colors.line,
  },
  indexMeta: {
    color: colors.dim,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  policiesStack: {
    display: 'grid',
    rowGap: '36px',
    alignContent: 'start',
  },
  policyCard: {
    scrollMarginTop: anchored,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
  },
  policyCardSelected: {
    borderColor: colors.accent,
    boxShadow: `0 0 0 1px ${colors.accent}, ${shape.shadow}`,
  },
  policyTop: {
    display: 'grid',
    gridTemplateColumns: '56px minmax(0, 1fr) auto',
    columnGap: space.sm,
    alignItems: 'center',
    paddingBlock: space.lg,
    paddingLeft: space.md,
    paddingRight: space.xl,
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
    borderTopLeftRadius: shape.radiusLg,
    borderTopRightRadius: shape.radiusLg,
  },
  policyNumber: {
    fontSize: '30px',
    fontWeight: font.weightHeavy,
    lineHeight: 1,
    color: colors.dim,
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'center',
  },
  policyName: {
    margin: 0,
    fontSize: '22px',
    fontWeight: font.weightHeavy,
    lineHeight: 1.2,
    color: colors.line,
  },
  toggleAll: {
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.dim },
    borderRadius: '15px',
    paddingBlock: space.xs,
    paddingInline: space.md,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  rulesList: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  ruleItem: {
    scrollMarginTop: anchored,
  },
  ruleDivider: {
    ...hairline,
  },
  ruleHeader: {
    display: 'grid',
    gridTemplateColumns: '56px minmax(0, 1fr) auto',
    columnGap: space.sm,
    alignItems: 'start',
    paddingBlock: space.lg,
    paddingLeft: space.md,
    paddingRight: space.xl,
    backgroundColor: { default: 'transparent', ':hover': colors.ground },
    cursor: 'pointer',
  },
  ruleItemLastHeader: {
    borderBottomLeftRadius: shape.radiusLg,
    borderBottomRightRadius: shape.radiusLg,
  },
  ruleBadgeCol: {
    display: 'flex',
    justifyContent: 'center',
    paddingTop: '1px',
  },
  ruleBadge: {
    fontFamily: font.mono,
    color: colors.line,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
    fontSize: font.sizeXs,
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  ruleProse: {
    minWidth: 0,
    maxWidth: '65ch',
  },
  chevronBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '24px',
    height: '24px',
    padding: 0,
    borderWidth: 0,
    borderRadius: '4px',
    backgroundColor: 'transparent',
    color: { default: colors.dim, ':hover': colors.line },
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  specBox: {
    marginTop: 0,
    marginBottom: space.lg,
    marginLeft: '76px',
    marginRight: space.xl,
    paddingBlock: space.lg,
    paddingInline: space.lg,
    backgroundColor: colors.ground,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    display: 'grid',
    rowGap: space.lg,
  },
  block: {
    display: 'grid',
    rowGap: space.sm,
  },
  blockDivider: {
    ...hairline,
    paddingTop: space.lg,
  },
  blockHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: space.md,
  },
  blockLabel: {
    margin: 0,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  blockActions: {
    marginLeft: 'auto',
    display: 'inline-flex',
    alignItems: 'center',
    gap: space.xs,
  },
  pillAction: {
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: 'transparent',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.dim },
    borderRadius: '14px',
    paddingBlock: '2px',
    paddingInline: space.sm,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  stepsWrap: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.xs,
  },
  stepLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    paddingBlock: '3px',
    paddingInline: '8px',
    borderRadius: shape.radiusSm,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.panelRule },
    backgroundColor: { default: colors.surface, ':hover': colors.surfaceBand },
    color: colors.line,
    textDecoration: 'none',
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  stepRef: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    color: colors.dim,
    fontVariantNumeric: 'tabular-nums',
  },
  muted: {
    margin: 0,
    color: colors.dim,
    fontSize: font.sizeSm,
    fontWeight: font.weightMedium,
  },
})

const policyAnchorId = (name: string) => `policy-${name}`
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {open ? <path d="M3.5 5.25 L7 8.75 L10.5 5.25" /> : <path d="M5.25 3.5 L8.75 7 L5.25 10.5" />}
    </svg>
  )
}

/** Client fallback when an older API snapshot omits `page.policies`: reconstruct from step rules. */
function derivePolicies(page: WorkflowPage): WorkflowPagePolicy[] {
  if (page.policies) return page.policies
  const byPolicy = new Map<string, Map<string, WorkflowPagePolicy['rules'][number]>>()
  for (const stage of page.stages) {
    for (const step of stage.steps) {
      const stepEntry = { ref: `${stage.n}.${step.n}`, step_guid: step.guid, stage_n: stage.n, step_n: step.n, stage_name: stage.name, step_name: step.name }
      for (const r of step.process.rules) {
        let rules = byPolicy.get(r.policy)
        if (!rules) {
          rules = new Map()
          byPolicy.set(r.policy, rules)
        }
        const existing = rules.get(r.id)
        if (existing) {
          if (!existing.steps.some((s) => s.ref === stepEntry.ref)) existing.steps.push(stepEntry)
        } else {
          rules.set(r.id, { guid: '', id: r.id, ref: r.ref, rule: r.rule, verified_by: r.verified_by, steps: [stepEntry] })
        }
      }
    }
  }
  return [...byPolicy.entries()].map(([name, rules]) => ({
    guid: '',
    name,
    rules: [...rules.values()],
  }))
}

function PoliciesContent({
  projectId,
  at,
  selectedPolicy,
  page,
}: {
  projectId: string
  at: string | null
  selectedPolicy: string | null
  page: WorkflowPage
}) {
  const [query, setQuery] = useState('')
  const [openRules, setOpenRules] = useState<Set<string>>(() => new Set())
  const [copiedRef, setCopiedRef] = useState<string | null>(null)
  const [historyTarget, setHistoryTarget] = useState<{ guid: string; label: string; eyebrow: string } | null>(null)

  const allPolicies = useMemo(() => derivePolicies(page), [page])
  const needle = query.trim().toLowerCase()
  const visiblePolicies = useMemo(() => {
    if (!needle) return allPolicies
    return allPolicies
      .map((p) => {
        if (p.name.toLowerCase().includes(needle)) return p
        const matchedRules = p.rules.filter(
          (r) =>
            r.id.toLowerCase().includes(needle) ||
            r.ref.toLowerCase().includes(needle) ||
            r.rule.toLowerCase().includes(needle) ||
            r.verified_by.toLowerCase().includes(needle) ||
            r.steps.some((s) => s.step_name.toLowerCase().includes(needle) || s.ref.includes(needle)),
        )
        return matchedRules.length > 0 ? { ...p, rules: matchedRules } : null
      })
      .filter((p): p is WorkflowPagePolicy => p !== null)
  }, [allPolicies, needle])

  const matchCount = visiblePolicies.reduce((sum, p) => sum + p.rules.length, 0)

  const toggleRule = (ref: string) =>
    setOpenRules((prev) => {
      const next = new Set(prev)
      if (next.has(ref)) next.delete(ref)
      else next.add(ref)
      return next
    })

  const togglePolicyRules = (refs: string[], open: boolean) =>
    setOpenRules((prev) => {
      const next = new Set(prev)
      for (const ref of refs) {
        if (open) next.add(ref)
        else next.delete(ref)
      }
      return next
    })

  const copyPolicyLink = (policyName: string, ref: string) => {
    const url = `${window.location.origin}${window.location.pathname}${href.policies(projectId, at, policyName)}`
    void navigator.clipboard?.writeText(url)
    setCopiedRef(ref)
    window.setTimeout(() => setCopiedRef((prev) => (prev === ref ? null : prev)), 1600)
  }

  useEffect(() => {
    if (!selectedPolicy) return
    scrollTo(policyAnchorId(selectedPolicy))
  }, [selectedPolicy])

  return (
    <div {...stylex.props(styles.page)} data-testid="policies-page">
      <p {...stylex.props(styles.version)}>Workflow {page.workflow_version}</p>

      {allPolicies.length > 0 && (
        <nav {...stylex.props(styles.indexNav)} aria-label="policies" data-testid="policies-list">
          <div {...stylex.props(styles.indexHeader)}>
            <h2 {...stylex.props(styles.indexHeading)}>Policies</h2>
            <div {...stylex.props(styles.filterWrap)}>
              {needle && (
                <>
                  <span {...stylex.props(styles.filterStatus)}>
                    {matchCount} {matchCount === 1 ? 'rule' : 'rules'}
                  </span>
                  <button type="button" onClick={() => setQuery('')} {...stylex.props(styles.clearButton)}>
                    clear
                  </button>
                </>
              )}
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setQuery('')
                    event.currentTarget.blur()
                  }
                }}
                placeholder="filter policies or rules…"
                aria-label="Filter policies or rules"
                data-testid="policies-filter"
                {...stylex.props(styles.filterInput)}
              />
            </div>
          </div>
          <ol {...stylex.props(styles.indexList)}>
            {allPolicies.map((p, index) => (
              <li key={p.name}>
                <button
                  type="button"
                  onClick={() => {
                    if (needle && !visiblePolicies.some((vp) => vp.name === p.name)) setQuery('')
                    window.requestAnimationFrame(() => scrollTo(policyAnchorId(p.name)))
                  }}
                  {...stylex.props(styles.indexButton)}
                >
                  <span {...stylex.props(styles.indexNum)}>{index + 1}</span>
                  <span {...stylex.props(styles.indexName)}>{p.name}</span>
                  <span {...stylex.props(styles.indexMeta)}>
                    {p.rules.length} {p.rules.length === 1 ? 'rule' : 'rules'}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      )}

      {allPolicies.length === 0 && <p {...stylex.props(styles.version)}>The workflow has no policies yet.</p>}
      {needle && visiblePolicies.length === 0 && <p {...stylex.props(styles.version)}>No policies or rules match “{query.trim()}”.</p>}

      <div {...stylex.props(styles.policiesStack)}>
        {visiblePolicies.map((p) => {
          const policyIndex = allPolicies.findIndex((candidate) => candidate.name === p.name) + 1
          const refs = p.rules.map((r) => r.ref)
          const allOpen = refs.length > 0 && refs.every((ref) => openRules.has(ref))
          return (
            <section
              key={p.name}
              id={policyAnchorId(p.name)}
              data-testid="policy-card"
              aria-label={`policy ${p.name}`}
              {...stylex.props(styles.policyCard, selectedPolicy === p.name && styles.policyCardSelected)}
            >
              <header {...stylex.props(styles.policyTop)}>
                <span {...stylex.props(styles.policyNumber)}>{policyIndex}</span>
                <h3 {...stylex.props(styles.policyName)}>{p.name}</h3>
                {refs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => togglePolicyRules(refs, !allOpen)}
                    {...stylex.props(styles.toggleAll)}
                  >
                    {allOpen ? 'close all rules' : 'open all rules'}
                  </button>
                )}
              </header>

              <ol aria-label={`${p.name} rules`} {...stylex.props(styles.rulesList)}>
                {p.rules.map((r, idx) => {
                  const isOpen = openRules.has(r.ref)
                  const isLast = idx === p.rules.length - 1
                  return (
                    <li
                      key={r.ref}
                      data-testid="policy-rule"
                      {...stylex.props(styles.ruleItem, idx > 0 && styles.ruleDivider)}
                    >
                      <div
                        onClick={(event) => {
                          if ((event.target as HTMLElement).closest('a, button')) return
                          if (window.getSelection()?.toString()) return
                          toggleRule(r.ref)
                        }}
                        {...stylex.props(styles.ruleHeader, isLast && !isOpen && styles.ruleItemLastHeader)}
                      >
                        <div {...stylex.props(styles.ruleBadgeCol)}>
                          <span {...stylex.props(styles.ruleBadge)}>§{r.id}</span>
                        </div>
                        <div {...stylex.props(styles.ruleProse)}>
                          <Markdown text={r.rule} emphasizeFirstSentence fullWidth />
                        </div>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-label={`${isOpen ? 'close' : 'open'} details for ${p.name} §${r.id}`}
                          onClick={() => toggleRule(r.ref)}
                          {...stylex.props(styles.chevronBtn)}
                        >
                          <Chevron open={isOpen} />
                        </button>
                      </div>

                      {isOpen && (
                        <div data-testid="policy-rule-detail" {...stylex.props(styles.specBox)}>
                          <div {...stylex.props(styles.block)}>
                            <div {...stylex.props(styles.blockHeader)}>
                              <p {...stylex.props(styles.blockLabel)}>Verified by</p>
                              <div {...stylex.props(styles.blockActions)}>
                                {r.guid && (
                                  <button
                                    type="button"
                                    aria-label={`history of ${p.name} §${r.id}`}
                                    onClick={() => setHistoryTarget({ guid: r.guid, label: `${p.name} §${r.id}`, eyebrow: 'Rule History' })}
                                    {...stylex.props(styles.pillAction)}
                                  >
                                    history ›
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => copyPolicyLink(p.name, r.ref)}
                                  {...stylex.props(styles.pillAction)}
                                >
                                  {copiedRef === r.ref ? 'copied' : 'copy link'}
                                </button>
                              </div>
                            </div>
                            {r.verified_by ? (
                              <div data-testid="rule-checked-by">
                                <Markdown text={r.verified_by} fullWidth />
                              </div>
                            ) : (
                              <p {...stylex.props(styles.muted)}>No verification method specified.</p>
                            )}
                          </div>

                          <div {...stylex.props(styles.block, styles.blockDivider)}>
                            <p {...stylex.props(styles.blockLabel)}>Checked at</p>
                            {r.steps.length > 0 ? (
                              <div {...stylex.props(styles.stepsWrap)}>
                                {r.steps.map((s) => (
                                  <a key={s.ref} href={href.process(projectId, at, s.step_guid)} {...stylex.props(styles.stepLink)}>
                                    <span {...stylex.props(styles.stepRef)}>{s.ref}</span>
                                    <span>{s.step_name}</span>
                                  </a>
                                ))}
                              </div>
                            ) : (
                              <p {...stylex.props(styles.muted)}>Not attached to any step.</p>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            </section>
          )
        })}
      </div>

      {historyTarget && (
        <StepHistoryModal
          projectId={projectId}
          guid={historyTarget.guid}
          label={historyTarget.label}
          eyebrow={historyTarget.eyebrow}
          onClose={() => setHistoryTarget(null)}
        />
      )}
    </div>
  )
}

/** The policies page: every policy in the workflow, matching ProcessPage's archival card structure. */
export function PoliciesPage({ projectId, at, policy }: { projectId: string; at: string | null; policy: string | null }) {
  const loaded = usePolled(() => api.workflowPage(projectId, at), `policies:${projectId}@${at ?? 'now'}`, at ? null : undefined, projectId)
  const page = loaded.status === 'ready' ? loaded.data : null
  const version = page?.workflow_version
  const staged = page ? stagedIndicatorOf(page.staged) : null
  return (
    <Shell
      title="Policies"
      version={version}
      aside={<ProjectNav projectId={projectId} at={at} version={version} nowHref={href.policies(projectId)} currentPage="policies" staged={staged} />}
    >
      <Loading loaded={loaded}>
        {(ready) => <PoliciesContent projectId={projectId} at={at} selectedPolicy={policy} page={ready} />}
      </Loading>
    </Shell>
  )
}
