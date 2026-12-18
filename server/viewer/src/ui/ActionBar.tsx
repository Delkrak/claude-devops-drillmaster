// Shared sticky action bar used by Process and Policies pages:
// crisp white floating bar with a "Go to" jump menu, global open/close toggle, and Ctrl+F filter.

import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef, useState } from 'react'
import { colors, font, shape, space } from '../styles/tokens.stylex'

export interface ActionBarJumpItem {
  id: string
  number?: string | number
  label: string
  meta?: string
  badge?: string
  badgeTone?: 'new' | 'changed' | 'note'
}

const styles = stylex.create({
  dock: {
    position: 'sticky',
    zIndex: 7,
    backgroundColor: colors.ground,
    paddingBottom: space.xs,
    paddingInline: '4px',
    marginBottom: `-${space.xs}`,
    marginInline: '-4px',
  },
  dockStandalone: {
    paddingTop: space.sm,
    marginTop: `-${space.sm}`,
  },
  card: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
    paddingBlock: '7px',
    paddingInline: space.lg,
    borderRadius: shape.radiusLg,
    backgroundColor: colors.surface,
    boxShadow: '0 6px 18px rgb(24 23 21 / 0.08)',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    fontFamily: font.sans,
    color: colors.line,
  },
  leftGroup: {
    display: 'inline-flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
  },
  btn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.dim },
    borderRadius: '14px',
    paddingBlock: '4px',
    paddingInline: space.md,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  btnOpen: {
    color: colors.line,
    borderColor: colors.dim,
    backgroundColor: colors.surfaceBand,
  },
  caret: {
    display: 'block',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.8px',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  caretOpen: {
    transform: 'rotate(180deg)',
  },
  menuAnchor: {
    position: 'relative',
  },
  menu: {
    position: 'absolute',
    top: 'calc(100% + 6px)',
    left: 0,
    zIndex: 30,
    minWidth: '240px',
    maxWidth: '340px',
    maxHeight: '60vh',
    overflowY: 'auto',
    padding: '6px',
    margin: 0,
    listStyle: 'none',
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusLg,
    boxShadow: '0 12px 30px rgb(23 26 24 / 0.16)',
    display: 'grid',
    rowGap: '2px',
  },
  menuItem: {
    display: 'grid',
    gridTemplateColumns: '22px minmax(0, 1fr) auto',
    columnGap: space.sm,
    alignItems: 'center',
    width: '100%',
    textAlign: 'start',
    paddingBlock: '6px',
    paddingInline: space.sm,
    borderWidth: 0,
    borderStyle: 'none',
    borderRadius: shape.radiusSm,
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
    color: colors.line,
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
  },
  menuItemNoNum: {
    gridTemplateColumns: 'minmax(0, 1fr) auto',
  },
  menuNum: {
    fontFamily: font.mono,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: colors.dim,
    fontVariantNumeric: 'tabular-nums',
  },
  menuLabelWrap: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    minWidth: 0,
  },
  menuLabel: {
    fontWeight: font.weightBold,
    color: colors.line,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  menuBadge: {
    fontSize: '10px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    borderRadius: '4px',
    paddingInline: '5px',
    paddingBlock: '1px',
    whiteSpace: 'nowrap',
  },
  menuBadgeNew: {
    color: colors.surface,
    backgroundColor: colors.diffAdded,
  },
  menuBadgeChanged: {
    color: colors.surface,
    backgroundColor: colors.line,
  },
  menuBadgeNote: {
    color: colors.line,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    textTransform: 'none',
    letterSpacing: '0',
    fontWeight: font.weightBold,
  },
  menuMeta: {
    fontSize: '11px',
    fontWeight: font.weightMedium,
    color: colors.dim,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  filterWrap: {
    marginLeft: 'auto',
    display: 'inline-flex',
    alignItems: 'center',
    gap: space.sm,
    flexShrink: 0,
  },
  filterInput: {
    width: '256px',
    height: '28px',
    paddingInline: space.md,
    borderRadius: '14px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.panelRule, ':focus-visible': colors.line },
    outline: 'none',
    backgroundColor: colors.surface,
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
    borderStyle: 'none',
    padding: 0,
    cursor: 'pointer',
    textDecoration: 'underline',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
  },
})

export function ActionBar({
  topPx = 0,
  standalone = true,
  dockRef,
  ariaLabel,
  testId = 'action-bar',
  goTo,
  toggleAll,
  filter,
}: {
  topPx?: number
  standalone?: boolean
  dockRef?: (el: HTMLDivElement | null) => void
  ariaLabel: string
  testId?: string
  goTo?: {
    label?: string
    items: readonly ActionBarJumpItem[]
    onSelect: (id: string) => void
  }
  toggleAll?: {
    label: string
    onClick: () => void
    testId?: string
  }
  filter?: {
    value: string
    onChange: (value: string) => void
    placeholder: string
    ariaLabel: string
    status?: string
    testId: string
  }
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuAnchorRef = useRef<HTMLDivElement | null>(null)
  const filterInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!filter) return
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'f') {
        const input = filterInputRef.current
        if (!input) return
        event.preventDefault()
        input.focus()
        input.select()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [Boolean(filter)])

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (menuAnchorRef.current && !menuAnchorRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  const hasGoTo = Boolean(goTo && goTo.items.length > 0)
  const hasFilterValue = Boolean(filter && filter.value.trim())

  return (
    <div ref={dockRef} style={{ top: `${topPx}px` }} {...stylex.props(styles.dock, standalone && styles.dockStandalone)}>
      <div role="toolbar" aria-label={ariaLabel} data-testid={testId} {...stylex.props(styles.card)}>
        <div {...stylex.props(styles.leftGroup)}>
          {hasGoTo && goTo && (
            <div ref={menuAnchorRef} {...stylex.props(styles.menuAnchor)}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                data-testid="action-bar-goto"
                onClick={() => setMenuOpen((was) => !was)}
                {...stylex.props(styles.btn, menuOpen && styles.btnOpen)}
              >
                <span>{goTo.label ?? 'Go to'}</span>
                <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden {...stylex.props(styles.caret, menuOpen && styles.caretOpen)}>
                  <path d="M2.5 4.25 L6 7.75 L9.5 4.25" />
                </svg>
              </button>
              {menuOpen && (
                <ul role="menu" data-testid="action-bar-goto-menu" {...stylex.props(styles.menu)}>
                  {goTo.items.map((item) => (
                    <li key={item.id} role="none">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false)
                          goTo.onSelect(item.id)
                        }}
                        {...stylex.props(styles.menuItem, item.number === undefined && styles.menuItemNoNum)}
                      >
                        {item.number !== undefined && <span {...stylex.props(styles.menuNum)}>{item.number}</span>}
                        <span {...stylex.props(styles.menuLabelWrap)}>
                          <span {...stylex.props(styles.menuLabel)}>{item.label}</span>
                          {item.badge && (
                            <span
                              {...stylex.props(
                                styles.menuBadge,
                                item.badgeTone === 'new' && styles.menuBadgeNew,
                                item.badgeTone === 'changed' && styles.menuBadgeChanged,
                                item.badgeTone === 'note' && styles.menuBadgeNote,
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                        </span>
                        {item.meta && <span {...stylex.props(styles.menuMeta)}>{item.meta}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {toggleAll && (
            <button
              type="button"
              data-testid={toggleAll.testId}
              onClick={toggleAll.onClick}
              {...stylex.props(styles.btn)}
            >
              {toggleAll.label}
            </button>
          )}
        </div>

        {filter && (
          <div {...stylex.props(styles.filterWrap)}>
            {hasFilterValue && (
              <>
                {filter.status && <span {...stylex.props(styles.filterStatus)}>{filter.status}</span>}
                <button type="button" onClick={() => filter.onChange('')} {...stylex.props(styles.clearButton)}>
                  clear
                </button>
              </>
            )}
            <input
              ref={filterInputRef}
              type="search"
              value={filter.value}
              onChange={(event) => filter.onChange(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  filter.onChange('')
                  event.currentTarget.blur()
                }
              }}
              placeholder={filter.placeholder}
              aria-label={filter.ariaLabel}
              data-testid={filter.testId}
              {...stylex.props(styles.filterInput)}
            />
          </div>
        )}
      </div>
    </div>
  )
}
