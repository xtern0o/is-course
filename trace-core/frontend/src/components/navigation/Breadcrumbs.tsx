import type { ReactNode } from 'react'
import type { UIMatch } from 'react-router-dom'
import { Link, useMatches } from 'react-router-dom'
import styles from './Breadcrumbs.module.css'

type BreadcrumbResolver = (match: UIMatch<unknown, unknown>) => ReactNode

export interface BreadcrumbHandle {
  breadcrumb?: ReactNode | BreadcrumbResolver
  breadcrumbTrail?: ReactNode
}

export interface BreadcrumbTrailItem {
  href?: string
  label: ReactNode
}

export function Breadcrumbs() {
  const matches = useMatches()
  const customTrail = matches.findLast((match) => {
    const handle = match.handle as BreadcrumbHandle | undefined
    return Boolean(handle?.breadcrumbTrail)
  })?.handle as BreadcrumbHandle | undefined

  if (customTrail?.breadcrumbTrail) return customTrail.breadcrumbTrail

  const items = matches.flatMap((match) => {
    const handle = match.handle as BreadcrumbHandle | undefined
    if (!handle?.breadcrumb) return []

    const label =
      typeof handle.breadcrumb === 'function'
        ? handle.breadcrumb(match)
        : handle.breadcrumb

    return [{ href: match.pathname, label }]
  })

  return <BreadcrumbTrail items={items} />
}

export function BreadcrumbTrail({ items }: { items: BreadcrumbTrailItem[] }) {
  return (
    <nav className={styles.breadcrumbs} aria-label="Навигационная цепочка">
      <ol>
        {items.map((item, index) => {
          const current = index === items.length - 1

          return (
            <li key={item.href ?? 'current'}>
              {index > 0 && (
                <span className={styles.separator} aria-hidden="true">
                  /
                </span>
              )}
              {current || !item.href ? (
                <span className={styles.current} aria-current="page">
                  {item.label}
                </span>
              ) : (
                <Link className={styles.link} to={item.href}>
                  {item.label}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
