import type { ItemTokensView, TokenTotals } from '../../types'
import { lineInWords, tokensInWords, totalsInWords } from '../tokenWords'

function Totals({ who, totals, testId, extra }: { who: string; totals: TokenTotals; testId: string; extra?: string }) {
  return (
    <li data-testid={testId}>
      {who}: {totalsInWords(totals)}
      {extra ? ` · ${extra}` : ''}
      {totals.lines.length > 0 && (
        <ul style={{ margin: 0, paddingInlineStart: '18px' }}>
          {totals.lines.map((line) => (
            <li key={`${line.model}-${line.speed}-${line.tier ?? ''}`} data-testid={`${testId}-line`}>
              {lineInWords(line)}
            </li>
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
export function ItemTokens({ tokens }: { tokens: ItemTokensView }) {
  const calls = `${tokens.drillmaster_calls} reviewer ${tokens.drillmaster_calls === 1 ? 'call' : 'calls'}`
  return (
    <ul data-testid="item-tokens" style={{ margin: 0, paddingInlineStart: '18px', fontSize: '13px', lineHeight: 1.6 }}>
      {tokens.agent ? <Totals who="Agent" totals={tokens.agent} testId="item-tokens-agent" /> : <li data-testid="item-tokens-agent">Agent: no transcript read</li>}
      {tokens.agent_after_delivery && <Totals who="Agent after the delivery, in no measure" totals={tokens.agent_after_delivery} testId="item-tokens-after" />}
      <Totals who="Drillmaster" totals={tokens.drillmaster} testId="item-tokens-drillmaster" extra={calls} />
      {tokens.partial.length > 0 && <li data-testid="item-tokens-partial">partial: {tokens.partial.join('; ')}</li>}
    </ul>
  )
}

/** The project's running total, for the work items page's header. */
export const projectTokensInWords = (tokens: { items: number; agent: TokenTotals; drillmaster: TokenTotals; unknown_reviewer_calls: number }) =>
  `Tokens on ${tokens.items} work ${tokens.items === 1 ? 'item' : 'items'}: Agent ${totalsInWords(tokens.agent)}, Drillmaster ${totalsInWords(tokens.drillmaster)}${tokens.unknown_reviewer_calls ? ` (partial: ${tokens.unknown_reviewer_calls} reviewer ${tokens.unknown_reviewer_calls === 1 ? 'attempt' : 'attempts'} not known)` : ''}`

export { tokensInWords }
