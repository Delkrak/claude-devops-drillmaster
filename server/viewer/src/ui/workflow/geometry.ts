// The pipeline's drawing grid, in SVG units: one line down the middle of a 900-wide drawing.

export const WIDTH = 900
export const AXIS = 450
export const BRANCH_OFFSET = 64
export const OVERVIEW_ROW = 58
export const STAGE_HEADER = 70
export const STEP_ROW = 80
export const SPLIT_HEIGHT = 2 * BRANCH_OFFSET + 40
export const AFTER_SPLIT = 30
export const ITEM_COLUMN = AXIS - 70
export const MEASURE_COLUMN = AXIS + 44

export function branchPath(leaveY: number, joinY: number, x: number, curveHeight = 34) {
  return `M${AXIS} ${leaveY} C${AXIS} ${leaveY + curveHeight / 2} ${x} ${leaveY + curveHeight / 2} ${x} ${leaveY + curveHeight} V${joinY - curveHeight} C${x} ${joinY - curveHeight / 2} ${AXIS} ${joinY - curveHeight / 2} ${AXIS} ${joinY}`
}

export const SIDING_OFFSET = 26
export const SIDING_HEIGHT = 84
export const AFTER_SIDING = 14

export const itemBoxWidth = (boxText: number | string) => 36 + String(boxText).length * 8

export const ROUTE_ROW = 46
export const ROUTE_SPLIT = 34

interface Alternative {
  alternative: { input: string; value: string } | null
}

export function branchOffsets(count: number): number[] {
  if (count === 2) return [-BRANCH_OFFSET, BRANCH_OFFSET]
  const spread = count === 3 ? 190 : Math.min(220, 75 * (count - 1))
  return Array.from({ length: count }, (_, i) => Math.round(-spread + (2 * spread * i) / (count - 1)))
}

export function splitAlternatives<Step extends Alternative>(steps: readonly Step[]): (Step | Step[])[] {
  const rows: (Step | Step[])[] = []
  let index = 0
  while (index < steps.length) {
    const step = steps[index]!
    const alt = step.alternative
    if (alt) {
      const group: Step[] = [step]
      const seen = new Set([alt.value])
      while (index + 1 < steps.length) {
        const nextStep = steps[index + 1]!
        if (nextStep.alternative && nextStep.alternative.input === alt.input && !seen.has(nextStep.alternative.value)) {
          group.push(nextStep)
          seen.add(nextStep.alternative.value)
          index++
        } else break
      }
      if (group.length > 1) {
        rows.push(group)
        index++
        continue
      }
    }
    rows.push(step)
    index++
  }
  return rows
}
