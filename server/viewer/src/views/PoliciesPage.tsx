// The policies page: inspired by ProcessPage — a clean Policies index + per-policy archival cards
// whose rules read cleanly like a document by default, with warm inset foldouts for verification,
// enforcing steps, copy link, and rule history.

import * as stylex from '@stylexjs/stylex'
import { useEffect, useMemo, useState } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import type { WorkflowPage, WorkflowPagePolicy } from '../types'
import { ActionBar, type ActionBarJumpItem } from '../ui/ActionBar'
import { HighlightText } from '../ui/HighlightText'
import { Loading } from '../ui/Loading'
import { Markdown } from '../ui/Markdown'
import { Shell } from '../ui/Shell'
import { ProjectNav, stagedIndicatorOf } from './ProjectNav'
import { StepHistoryModal } from './workflow/StepHistoryModal'
import { ToolCapturesCard } from './workflow/ToolCapturesCard'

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
  const [searchClosedRules, setSearchClosedRules] = useState<Set<string>>(() => new Set())
  const [copiedRef, setCopiedRef] = useState<string | null>(null)
  const [historyTarget, setHistoryTarget] = useState<{ guid: string; label: string; eyebrow: string } | null>(null)
  const [actionBarEl, setActionBarEl] = useState<HTMLDivElement | null>(null)
  const [actionBarHeight, setActionBarHeight] = useState(0)
  const [mobileHeader, setMobileHeader] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 960 : false))

  const allPolicies = useMemo(() => derivePolicies(page), [page])
  const needle = query.trim().toLowerCase()

  useEffect(() => {
    setSearchClosedRules(new Set())
  }, [needle])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 960px)')
    const sync = () => setMobileHeader(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (!actionBarEl) {
      setActionBarHeight(0)
      return
    }
    const update = () => setActionBarHeight(Math.round(actionBarEl.getBoundingClientRect().height))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(actionBarEl)
    return () => ro.disconnect()
  }, [actionBarEl])

  const headerOffset = mobileHeader ? 52 : 0
  const scrollToBelowBar = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    const y = el.getBoundingClientRect().top + window.scrollY - (headerOffset + actionBarHeight + 16)
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' })
  }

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

  const autoOpenedRuleRefs = useMemo(() => {
    const set = new Set<string>()
    if (!needle) return set
    for (const p of visiblePolicies) {
      for (const r of p.rules) {
        if (
          !searchClosedRules.has(r.ref) &&
          (r.verified_by.toLowerCase().includes(needle) || r.steps.some((s) => s.step_name.toLowerCase().includes(needle) || s.ref.includes(needle)))
        ) {
          set.add(r.ref)
        }
      }
    }
    return set
  }, [visiblePolicies, needle, searchClosedRules])

  const effectiveOpenRules = needle ? new Set<string>([...openRules, ...autoOpenedRuleRefs]) : openRules
  const allVisibleRuleRefs = visiblePolicies.flatMap((p) => p.rules.map((r) => r.ref))
  const allRulesOpen = allVisibleRuleRefs.length > 0 && allVisibleRuleRefs.every((ref) => effectiveOpenRules.has(ref))
  const matchCount = allVisibleRuleRefs.length

  const toggleRule = (ref: string) => {
    if (needle && autoOpenedRuleRefs.has(ref)) {
      setSearchClosedRules((prev) => new Set(prev).add(ref))
      setOpenRules((prev) => {
        if (!prev.has(ref)) return prev
        const next = new Set(prev)
        next.delete(ref)
        return next
      })
      return
    }
    setOpenRules((prev) => {
      const next = new Set(prev)
      if (next.has(ref)) next.delete(ref)
      else next.add(ref)
      return next
    })
    if (needle && searchClosedRules.has(ref)) {
      setSearchClosedRules((prev) => {
        const next = new Set(prev)
        next.delete(ref)
        return next
      })
    }
  }

  const togglePolicyRules = (refs: string[], open: boolean) => {
    setOpenRules((prev) => {
      const next = new Set(prev)
      for (const ref of refs) {
        if (open) next.add(ref)
        else next.delete(ref)
      }
      return next
    })
    if (needle) {
      setSearchClosedRules((prev) => {
        const next = new Set(prev)
        for (const ref of refs) {
          if (open) next.delete(ref)
          else next.add(ref)
        }
        return next
      })
    }
  }

  const copyPolicyLink = (policyName: string, ref: string) => {
    const url = `${window.location.origin}${window.location.pathname}${href.policies(projectId, at, policyName)}`
    void navigator.clipboard?.writeText(url)
    setCopiedRef(ref)
    window.setTimeout(() => setCopiedRef((prev) => (prev === ref ? null : prev)), 1600)
  }

  useEffect(() => {
    if (!selectedPolicy) return
    scrollToBelowBar(policyAnchorId(selectedPolicy))
  }, [selectedPolicy])

  const visibleCaptures = useMemo(() => {
    if (!needle) return page.tool_captures
    return page.tool_captures.filter(
      (cap) => cap.name.toLowerCase().includes(needle) || cap.command.toLowerCase().includes(needle) || cap.keep.toLowerCase().includes(needle),
    )
  }, [page.tool_captures, needle])

  const jumpItems: ActionBarJumpItem[] = [
    ...allPolicies.map((p, index) => ({
      id: policyAnchorId(p.name),
      number: index + 1,
      label: p.name,
      meta: `${p.rules.length} ${p.rules.length === 1 ? 'rule' : 'rules'}`,
    })),
    ...(visibleCaptures.length > 0 ? [{ id: 'policies-tool-captures', label: 'Tool captures', meta: `${visibleCaptures.length}` }] : []),
  ]

  return (
    <div {...stylex.props(styles.page)} data-testid="policies-page">
      {allPolicies.length > 0 && (
        <ActionBar
          topPx={headerOffset}
          standalone
          dockRef={setActionBarEl}
          ariaLabel="policies controls"
          testId="policies-controls"
          goTo={{
            label: 'Go to',
            items: jumpItems,
            onSelect: (id) => {
              if (needle && !document.getElementById(id)) setQuery('')
              window.requestAnimationFrame(() => scrollToBelowBar(id))
            },
          }}
          toggleAll={
            allVisibleRuleRefs.length > 0
              ? {
                  label: allRulesOpen ? 'close all rules' : 'open all rules',
                  onClick: () => togglePolicyRules(allVisibleRuleRefs, !allRulesOpen),
                  testId: 'toggle-all-rules',
                }
              : undefined
          }
          filter={{
            value: query,
            onChange: setQuery,
            placeholder: 'filter policies or rules… (Ctrl+F)',
            ariaLabel: 'Filter policies or rules',
            status: `${matchCount} ${matchCount === 1 ? 'rule' : 'rules'}`,
            testId: 'policies-filter',
          }}
        />
      )}

      {allPolicies.length === 0 && visibleCaptures.length === 0 && <p {...stylex.props(styles.version)}>The workflow has no policies yet.</p>}
      {needle && visiblePolicies.length === 0 && visibleCaptures.length === 0 && <p {...stylex.props(styles.version)}>No policies, rules, or captures match “{query.trim()}”.</p>}

      <div {...stylex.props(styles.policiesStack)}>
        {visiblePolicies.map((p) => {
          const policyIndex = allPolicies.findIndex((candidate) => candidate.name === p.name) + 1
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
                <h3 {...stylex.props(styles.policyName)}>
                  <HighlightText text={p.name} query={needle} />
                </h3>
              </header>

              <ol aria-label={`${p.name} rules`} {...stylex.props(styles.rulesList)}>
                {p.rules.map((r, idx) => {
                  const isOpen = effectiveOpenRules.has(r.ref)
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
                          <span {...stylex.props(styles.ruleBadge)}>
                            §<HighlightText text={r.id} query={needle} />
                          </span>
                        </div>
                        <div {...stylex.props(styles.ruleProse)}>
                          <Markdown text={r.rule} emphasizeFirstSentence fullWidth highlight={needle} />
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
                                <Markdown text={r.verified_by} fullWidth highlight={needle} />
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
                                    <span {...stylex.props(styles.stepRef)}>
                                      <HighlightText text={s.ref} query={needle} />
                                    </span>
                                    <span>
                                      <HighlightText text={s.step_name} query={needle} />
                                    </span>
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
        <ToolCapturesCard id="policies-tool-captures" captures={visibleCaptures} highlight={needle} />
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
