import { Mail, MessageSquareText } from 'lucide-react'
import { cn } from '../../../shared/lib/cn'
import styles from './ApplicationTextBlock.module.css'

export function ApplicationTextBlock({
  kind,
  text,
  label,
  className,
}: {
  kind: 'letter' | 'review'
  text: string
  label?: string
  className?: string
}) {
  const Icon = kind === 'letter' ? Mail : MessageSquareText

  return (
    <div className={cn(styles.block, styles[kind], className)}>
      <span>
        <Icon size={15} />
        {label ??
          (kind === 'letter'
            ? 'Ваше сопроводительное письмо'
            : 'Комментарий управляющего')}
      </span>
      <p>{text}</p>
    </div>
  )
}
