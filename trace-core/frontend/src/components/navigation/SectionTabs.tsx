import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../shared/lib/cn'
import styles from './SectionTabs.module.css'

export interface SectionTabItem<T extends string> {
  id: T
  label: string
  to?: string
  badge?: string | number
}

export function SectionTabs<T extends string>({
  items,
  activeId,
  ariaLabel,
  onChange,
}: {
  items: readonly SectionTabItem<T>[]
  activeId: T
  ariaLabel: string
  onChange?: (id: T) => void
}) {
  const tabsRef = useRef<HTMLElement>(null)
  const tabRefs = useRef<(HTMLElement | null)[]>([])
  const [indicator, setIndicator] = useState({
    left: 0,
    width: 0,
    visible: false,
  })

  useLayoutEffect(() => {
    const updateIndicator = () => {
      const activeIndex = items.findIndex(({ id }) => id === activeId)
      const activeTab = tabRefs.current[activeIndex]
      const content = activeTab?.firstElementChild as HTMLElement | null
      if (!activeTab || !content) return

      setIndicator({
        left: activeTab.offsetLeft + content.offsetLeft,
        width: content.offsetWidth,
        visible: true,
      })
    }

    updateIndicator()

    const observer = new ResizeObserver(updateIndicator)
    if (tabsRef.current) observer.observe(tabsRef.current)
    tabRefs.current.forEach((tab) => {
      if (tab) observer.observe(tab)
    })

    return () => observer.disconnect()
  }, [activeId, items])

  return (
    <nav className={styles.tabs} aria-label={ariaLabel} ref={tabsRef}>
      {items.map((item, index) => {
        const active = item.id === activeId
        const content = (
          <span className={styles.tabContent}>
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span className={styles.badge}>{item.badge}</span>
            )}
          </span>
        )
        const className = cn(styles.tab, active && styles.activeTab)
        const setRef = (node: HTMLElement | null) => {
          tabRefs.current[index] = node
        }

        return item.to ? (
          <Link
            aria-current={active ? 'page' : undefined}
            className={className}
            key={item.id}
            ref={setRef}
            to={item.to}
          >
            {content}
          </Link>
        ) : (
          <button
            aria-current={active ? 'page' : undefined}
            className={className}
            key={item.id}
            onClick={() => onChange?.(item.id)}
            ref={setRef}
            type="button"
          >
            {content}
          </button>
        )
      })}

      <span
        aria-hidden="true"
        className={cn(
          styles.indicator,
          indicator.visible && styles.visibleIndicator,
        )}
        style={{
          width: indicator.width,
          transform: `translateX(${indicator.left}px)`,
        }}
      />
    </nav>
  )
}
