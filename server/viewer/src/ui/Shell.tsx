import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { href } from '../router'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import { dayAndTime } from '../time'

const TOP_BAR = '@media (max-width: 960px)'

const styles = stylex.create({
  root: {
    minHeight: '100vh',
    backgroundColor: colors.ground,
    color: colors.line,
    fontFamily: font.sans,
    display: { default: 'grid', [TOP_BAR]: 'block' },
    gridTemplateColumns: { default: `${shape.railWidth} minmax(0, 1fr)`, [TOP_BAR]: 'none' },
  },
  rail: {
    position: 'sticky',
    top: 0,
    zIndex: 5,
    height: { default: '100vh', [TOP_BAR]: shape.headerHeight },
    overflowY: { default: 'auto', [TOP_BAR]: 'visible' },
    display: 'flex',
    flexDirection: { default: 'column', [TOP_BAR]: 'row' },
    alignItems: { default: 'stretch', [TOP_BAR]: 'center' },
    gap: { default: space.lg, [TOP_BAR]: space.md },
    paddingBlock: { default: space.xl, [TOP_BAR]: 0 },
    paddingInline: { default: space.lg, [TOP_BAR]: space.lg },
    backgroundColor: colors.surface,
    borderRightWidth: { default: shape.borderWidth, [TOP_BAR]: 0 },
    borderRightStyle: 'solid',
    borderRightColor: colors.rule,
    borderBottomWidth: { default: 0, [TOP_BAR]: shape.borderWidth },
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  brandBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: '3px',
    flexShrink: 0,
  },
  brand: {
    display: 'block',
    fontFamily: font.brand,
    fontWeight: 800,
    fontSize: { default: '36px', [TOP_BAR]: font.sizeBrand },
    letterSpacing: { default: '0.11em', [TOP_BAR]: '0.12em' },
    color: { default: colors.line, ':hover': colors.accent },
    textDecoration: 'none',
    lineHeight: 0.95,
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '3px',
    borderRadius: '3px',
  },
  liveRow: {
    display: { default: 'inline-flex', [TOP_BAR]: 'none' },
    alignItems: 'center',
    gap: '6px',
    fontSize: font.sizeXs,
    fontFamily: font.mono,
    color: colors.dim,
  },
  liveDot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    backgroundColor: colors.helped,
    flexShrink: 0,
  },
  aside: {
    display: 'flex',
    flexDirection: { default: 'column', [TOP_BAR]: 'row' },
    alignItems: { default: 'stretch', [TOP_BAR]: 'center' },
    gap: { default: space.md, [TOP_BAR]: space.md },
    marginInlineStart: { default: 0, [TOP_BAR]: 'auto' },
    flexGrow: { default: 1, [TOP_BAR]: 0 },
    minWidth: 0,
  },
  navGroup: {
    display: 'flex',
    flexDirection: { default: 'column', [TOP_BAR]: 'row' },
    gap: { default: '3px', [TOP_BAR]: space.sm },
  },
  navHeading: {
    display: { default: 'block', [TOP_BAR]: 'none' },
    margin: 0,
    paddingInline: space.sm,
    paddingBottom: space.xs,
    color: colors.notReached,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
  },
  link: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: { default: 'space-between', [TOP_BAR]: 'flex-start' },
    gap: '6px',
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
    fontWeight: font.weightBold,
    fontSize: { default: '14px', [TOP_BAR]: font.sizeSm },
    textDecoration: 'none',
    paddingBlock: { default: '8px', [TOP_BAR]: '4px' },
    paddingInline: { default: space.md, [TOP_BAR]: space.xs },
    borderRadius: { default: shape.radiusSm, [TOP_BAR]: '2px' },
    borderLeftWidth: { default: '2.5px', [TOP_BAR]: 0 },
    borderLeftStyle: 'solid',
    borderLeftColor: 'transparent',
    borderBottomWidth: { default: 0, [TOP_BAR]: '2px' },
    borderBottomStyle: 'solid',
    borderBottomColor: 'transparent',
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  current: {
    color: { default: colors.accent, ':hover': colors.accent },
    backgroundColor: { default: colors.accentSoft, ':hover': colors.accentSoft },
    borderLeftColor: { default: colors.accent, [TOP_BAR]: 'transparent' },
    borderBottomColor: { default: 'transparent', [TOP_BAR]: colors.accent },
    cursor: 'default',
  },
  dot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    flexShrink: 0,
  },
  dotBone: { backgroundColor: colors.accent },
  dotSand: { backgroundColor: colors.sand },
  momentWrap: {
    display: 'flex',
    flexDirection: { default: 'column', [TOP_BAR]: 'row' },
    alignItems: { default: 'flex-start', [TOP_BAR]: 'center' },
    gap: space.xs,
    paddingBlock: { default: space.sm, [TOP_BAR]: 0 },
    paddingInline: { default: space.sm, [TOP_BAR]: 0 },
    borderRadius: shape.radiusSm,
    backgroundColor: { default: colors.surfaceBand, [TOP_BAR]: 'transparent' },
    borderWidth: { default: shape.borderWidth, [TOP_BAR]: 0 },
    borderStyle: 'solid',
    borderColor: colors.rule,
  },
  moment: {
    whiteSpace: { default: 'normal', [TOP_BAR]: 'nowrap' },
    color: colors.dim,
    fontFamily: font.mono,
    fontSize: font.sizeXs,
    lineHeight: 1.35,
  },
  ownerCard: {
    display: { default: 'grid', [TOP_BAR]: 'none' },
    rowGap: space.xs,
    marginTop: 'auto',
    paddingBlock: space.md,
    paddingInline: space.md,
    borderRadius: shape.radiusLg,
    backgroundColor: colors.sandSoft,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.sand,
    textDecoration: 'none',
    color: colors.line,
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.sand}` },
  },
  ownerCardLabel: {
    color: colors.sand,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  ownerCardText: {
    margin: 0,
    fontSize: font.sizeXs,
    lineHeight: 1.4,
    color: colors.line,
  },
  searchForm: {
    display: 'flex',
    flexDirection: { default: 'column', [TOP_BAR]: 'row' },
    alignItems: { default: 'stretch', [TOP_BAR]: 'center' },
    gap: space.xs,
    flexShrink: 0,
  },
  find: {
    width: { default: '100%', [TOP_BAR]: '128px' },
    height: '32px',
    paddingInline: space.md,
    borderRadius: shape.radiusSm,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.panelRule, ':focus-visible': colors.accent },
    outline: 'none',
    backgroundColor: colors.ground,
    color: colors.line,
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightBold,
    '::placeholder': { color: colors.dim },
  },
  notFound: { color: colors.sand, fontSize: font.sizeXs, fontWeight: font.weightBold, whiteSpace: 'nowrap' },
  main: {
    minWidth: 0,
  },
  visuallyHidden: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' },
})

export function Shell({
  title,
  version,
  aside,
  children,
}: {
  title: string
  version?: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <div {...stylex.props(styles.root)}>
      <header {...stylex.props(styles.rail)}>
        <div {...stylex.props(styles.brandBlock)}>
          <a href={href.home()} {...stylex.props(styles.brand)}>
            DRILLMASTER
          </a>
          <span {...stylex.props(styles.liveRow)}>
            <span aria-hidden {...stylex.props(styles.liveDot)} />
            live
          </span>
        </div>
        {aside && <div {...stylex.props(styles.aside)}>{aside}</div>}
      </header>
      <main {...stylex.props(styles.main)}>
        <h1 {...stylex.props(styles.visuallyHidden)}>{title}</h1>
        {children}
      </main>
    </div>
  )
}

export const NavGroup = ({ heading, children }: { heading: string; children: ReactNode }) => (
  <nav aria-label="pages" {...stylex.props(styles.navGroup)}>
    <span aria-hidden {...stylex.props(styles.navHeading)}>
      {heading}
    </span>
    {children}
  </nav>
)

export const HeaderLink = ({
  to,
  children,
  current = false,
  dot = null,
  tip,
}: {
  to: string
  children: ReactNode
  current?: boolean
  dot?: 'bone' | 'sand' | null
  tip?: string
}) => (
  <a href={to} aria-current={current ? 'page' : undefined} data-tip={tip} {...stylex.props(styles.link, current && styles.current)}>
    {children}
    {dot && <span aria-hidden data-testid="nav-staged-dot" data-tone={dot} {...stylex.props(styles.dot, dot === 'sand' ? styles.dotSand : styles.dotBone)} />}
  </a>
)

export function MomentLabel({ at, version, nowHref }: { at: string; version?: string; nowHref: string }) {
  return (
    <div {...stylex.props(styles.momentWrap)}>
      <span data-testid="moment" {...stylex.props(styles.moment)}>
        {dayAndTime(at)} UTC{version ? ` · workflow ${version}` : ''}
      </span>
      <HeaderLink to={nowHref}>now</HeaderLink>
    </div>
  )
}

export function OwnerRailCard({ to, title, text }: { to: string; title: string; text: string }) {
  return (
    <a href={to} data-testid="rail-owner-card" {...stylex.props(styles.ownerCard)}>
      <span {...stylex.props(styles.ownerCardLabel)}>◆ {title}</span>
      <p {...stylex.props(styles.ownerCardText)}>{text}</p>
    </a>
  )
}

const isEditableTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)

/** Finds a work item by its key (`KEE-12`, `#12`, a bare `12`) or its id (`wi_...`); `hrefOfWorkItem` says where it is, or null for none. */
export function FindBox({ hrefOfWorkItem, soughtOf }: { hrefOfWorkItem: (typed: string) => Promise<string | null>; soughtOf: (typed: string) => string | null }) {
  const [missing, setMissing] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !isEditableTarget(event.target)) {
        event.preventDefault()
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const typed = new FormData(event.currentTarget).get('find')?.toString() ?? ''
    const sought = soughtOf(typed)
    if (sought === null) return
    const workItemHref = await hrefOfWorkItem(typed)
    if (workItemHref) {
      setMissing(null)
      window.location.hash = workItemHref
    } else setMissing(sought)
  }

  return (
    <form role="search" onSubmit={onSubmit} {...stylex.props(styles.searchForm)}>
      <input
        ref={inputRef}
        name="find"
        placeholder="find key or id"
        aria-label="find a work item by its key or id"
        autoComplete="off"
        spellCheck={false}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setMissing(null)
            event.currentTarget.value = ''
            event.currentTarget.blur()
          }
        }}
        {...stylex.props(styles.find)}
      />
      {missing && <span {...stylex.props(styles.notFound)}>no {missing}</span>}
    </form>
  )
}
