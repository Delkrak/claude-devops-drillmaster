import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { ItemTokensView, TokenLine, TokenTotals } from '../../types'
import { costInWords, lineBreakdownInWords, modelNameInWords, tokensInWords, totalsInWords } from '../tokenWords'

const styles = stylex.create({
  card: {
    backgroundColor: colors.ground,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    overflow: 'hidden',
    fontFamily: font.sans,
    color: colors.line,
  },
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    paddingBlock: '7px',
    paddingInline: space.md,
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  kicker: {
    margin: 0,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: colors.dim,
  },
  headerRight: {
    display: 'inline-flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: space.sm,
  },
  totalCost: {
    fontSize: font.sizeMd,
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    color: colors.line,
  },
  totalTokens: {
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    fontVariantNumeric: 'tabular-nums',
    color: colors.dim,
  },
  list: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  embeddedWrap: {
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
    backgroundColor: colors.ground,
    fontFamily: font.sans,
    color: colors.line,
  },
  compactList: {
    margin: 0,
    paddingBlock: space.sm,
    paddingInline: space.lg,
    listStyle: 'none',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: space.md,
    rowGap: space.xs,
    fontSize: font.sizeXs,
    color: colors.dim,
  },
  row: {
    paddingBlock: space.sm,
    paddingInline: space.lg,
    display: 'grid',
    rowGap: '6px',
  },
  rowDivider: {
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
  },
  rowAfter: {
    backgroundColor: colors.surface,
  },
  summaryLine: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: '4px',
    rowGap: '2px',
    fontSize: font.sizeSm,
    lineHeight: 1.4,
    fontVariantNumeric: 'tabular-nums',
  },
  who: {
    fontWeight: font.weightHeavy,
    color: colors.line,
  },
  whoMuted: {
    fontWeight: font.weightBold,
    color: colors.dim,
  },
  metricTokens: {
    color: colors.dim,
    fontWeight: font.weightMedium,
  },
  metricCost: {
    color: colors.line,
    fontWeight: font.weightHeavy,
  },
  metricExtra: {
    color: colors.dim,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
  },
  modelList: {
    margin: 0,
    padding: 0,
    paddingLeft: space.md,
    listStyle: 'none',
    display: 'grid',
    rowGap: '4px',
  },
  modelLine: {
    fontSize: font.sizeXs,
    lineHeight: 1.45,
    fontVariantNumeric: 'tabular-nums',
    color: colors.dim,
  },
  modelBadge: {
    fontFamily: font.mono,
    fontSize: '11.5px',
    fontWeight: font.weightBold,
    color: colors.line,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '5px',
    paddingBlock: '1px',
  },
  modelCost: {
    fontWeight: font.weightHeavy,
    color: colors.line,
  },
  partialRow: {
    paddingBlock: '6px',
    paddingInline: space.lg,
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
    backgroundColor: colors.surfaceBand,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    color: colors.dim,
  },
  partialChip: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightBold,
    color: colors.dim,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
  },
})

function ModelLine({ line, testId }: { line: TokenLine; testId: string }) {
  return (
    <li data-testid={`${testId}-line`} {...stylex.props(styles.modelLine)}>
      <span {...stylex.props(styles.modelBadge)}>{modelNameInWords(line)}</span>
      {': '}
      {lineBreakdownInWords(line)}
      {' · '}
      <span {...stylex.props(styles.modelCost)}>{costInWords(line.cost)}</span>
    </li>
  )
}

function TotalsRow({
  who,
  totals,
  testId,
  extra,
  divider = false,
  muted = false,
}: {
  who: string
  totals: TokenTotals
  testId: string
  extra?: string
  divider?: boolean
  muted?: boolean
}) {
  return (
    <li data-testid={testId} {...stylex.props(styles.row, divider && styles.rowDivider, muted && styles.rowAfter)}>
      <div {...stylex.props(styles.summaryLine)}>
        <span {...stylex.props(muted ? styles.whoMuted : styles.who)}>{who}:</span>{' '}
        <span {...stylex.props(styles.metricTokens)}>{tokensInWords(totals.tokens)}</span>
        {' · '}
        <span {...stylex.props(styles.metricCost)}>{costInWords(totals.cost)}</span>
        {extra ? <span {...stylex.props(styles.metricExtra)}> · {extra}</span> : null}
      </div>
      {totals.lines.length > 0 && (
        <ul {...stylex.props(styles.modelList)}>
          {totals.lines.map((line) => (
            <ModelLine key={`${line.model}-${line.speed}-${line.tier ?? ''}`} line={line} testId={testId} />
          ))}
        </ul>
      )}
    </li>
  )
}

/**
 * What the work item cost in tokens (issue #69): Agent's from its transcripts up to the delivery,
 * Drillmaster's reviewer calls on it, Agent's after the delivery apart, and why it is partial.
 */
export function ItemTokens({ tokens, embedded = false }: { tokens: ItemTokensView; embedded?: boolean }) {
  const calls = `${tokens.drillmaster_calls} reviewer ${tokens.drillmaster_calls === 1 ? 'call' : 'calls'}`
  const isEmpty = !tokens.agent && !tokens.agent_after_delivery && tokens.drillmaster.lines.length === 0 && tokens.drillmaster.tokens === 0

  if (isEmpty) {
    return (
      <div aria-label="Cost breakdown" {...stylex.props(embedded ? styles.embeddedWrap : styles.card)}>
        <ul data-testid="item-tokens" {...stylex.props(styles.compactList)}>
          {!embedded && (
            <li aria-hidden {...stylex.props(styles.kicker)}>
              Cost &amp; tokens
            </li>
          )}
          <li data-testid="item-tokens-agent">Agent: no transcript read</li>
          <li data-testid="item-tokens-drillmaster">
            Drillmaster: {totalsInWords(tokens.drillmaster)} · {calls}
          </li>
          {tokens.partial.length > 0 && (
            <li data-testid="item-tokens-partial" {...stylex.props(styles.partialChip)}>
              partial: {tokens.partial.join('; ')}
            </li>
          )}
        </ul>
      </div>
    )
  }

  const totalTokens = (tokens.agent?.tokens ?? 0) + tokens.drillmaster.tokens
  const knownCost =
    tokens.agent && tokens.agent.cost !== null && tokens.drillmaster.cost !== null
      ? tokens.agent.cost + tokens.drillmaster.cost
      : !tokens.agent && tokens.drillmaster.cost !== null
        ? tokens.drillmaster.cost
        : null

  return (
    <div aria-label="Cost breakdown" {...stylex.props(embedded ? styles.embeddedWrap : styles.card)}>
      {!embedded && (
        <header {...stylex.props(styles.header)}>
          <h3 {...stylex.props(styles.kicker)}>Cost &amp; tokens</h3>
          <div {...stylex.props(styles.headerRight)}>
            {knownCost !== null && (
              <span data-testid="item-tokens-total-cost" {...stylex.props(styles.totalCost)}>
                {costInWords(knownCost)}
              </span>
            )}
            <span data-testid="item-tokens-total-tokens" {...stylex.props(styles.totalTokens)}>
              {tokensInWords(totalTokens)}
            </span>
          </div>
        </header>
      )}
      <ul data-testid="item-tokens" {...stylex.props(styles.list)}>
        {tokens.agent ? (
          <TotalsRow who="Agent" totals={tokens.agent} testId="item-tokens-agent" />
        ) : (
          <li data-testid="item-tokens-agent" {...stylex.props(styles.row)}>
            <span {...stylex.props(styles.whoMuted)}>Agent: no transcript read</span>
          </li>
        )}
        <TotalsRow who="Drillmaster" totals={tokens.drillmaster} testId="item-tokens-drillmaster" extra={calls} divider />
        {tokens.agent_after_delivery && (
          <TotalsRow
            who="Agent after the delivery, in no measure"
            totals={tokens.agent_after_delivery}
            testId="item-tokens-after"
            divider
            muted
          />
        )}
        {tokens.partial.length > 0 && (
          <li data-testid="item-tokens-partial" {...stylex.props(styles.partialRow)}>
            partial: {tokens.partial.join('; ')}
          </li>
        )}
      </ul>
    </div>
  )
}

/** The project's running total, for the work items page's header. */
export const projectTokensInWords = (tokens: { items: number; agent: TokenTotals; drillmaster: TokenTotals; unknown_reviewer_calls: number }) =>
  `Tokens on ${tokens.items} work ${tokens.items === 1 ? 'item' : 'items'}: Agent ${totalsInWords(tokens.agent)}, Drillmaster ${totalsInWords(tokens.drillmaster)}${tokens.unknown_reviewer_calls ? ` (partial: ${tokens.unknown_reviewer_calls} reviewer ${tokens.unknown_reviewer_calls === 1 ? 'attempt' : 'attempts'} not known)` : ''}`

export { tokensInWords }
