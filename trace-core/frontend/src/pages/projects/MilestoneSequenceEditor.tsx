import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import type { ProjectMilestonePayload } from '../../entities/project/api/project-api'
import { cn } from '../../shared/lib/cn'
import styles from './MilestoneSequenceEditor.module.css'

interface MilestoneSequenceEditorProps {
  items: ProjectMilestonePayload[]
  onChange: (items: ProjectMilestonePayload[]) => void
  disabled?: boolean
}

const emptyMilestone = (): ProjectMilestonePayload => ({
  title: '',
  description: null,
})

export function MilestoneSequenceEditor({
  items,
  onChange,
  disabled = false,
}: MilestoneSequenceEditorProps) {
  const [draggedIndex, setDraggedIndex] = useState<number>()
  const [dropIndex, setDropIndex] = useState<number>()

  const update = (
    index: number,
    field: keyof ProjectMilestonePayload,
    value: string,
  ) => {
    onChange(
      items.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: value || (field === 'description' ? null : '') }
          : item,
      ),
    )
  }

  const move = (index: number, offset: -1 | 1) => {
    const destination = index + offset
    if (destination < 0 || destination >= items.length) return

    const next = [...items]
    ;[next[index], next[destination]] = [next[destination], next[index]]
    onChange(next)
  }

  const drop = (destination: number) => {
    if (draggedIndex === undefined || draggedIndex === destination) {
      setDraggedIndex(undefined)
      setDropIndex(undefined)
      return
    }

    const next = [...items]
    const [dragged] = next.splice(draggedIndex, 1)
    next.splice(destination, 0, dragged)
    onChange(next)
    setDraggedIndex(undefined)
    setDropIndex(undefined)
  }

  return (
    <div className={styles.editor}>
      <ol className={styles.timeline}>
        {items.map((item, index) => (
          <li
            className={cn(
              styles.item,
              draggedIndex === index && styles.dragging,
              dropIndex === index &&
                draggedIndex !== index &&
                styles.dropTarget,
            )}
            key={index}
            onDragOver={(event) => {
              if (disabled || draggedIndex === undefined) return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
              setDropIndex(index)
            }}
            onDrop={(event) => {
              event.preventDefault()
              drop(index)
            }}
          >
            <div className={styles.marker} aria-hidden="true">
              <span>{index + 1}</span>
            </div>

            <div className={styles.fields}>
              <div className={styles.itemHeader}>
                <div className={styles.itemTitle}>
                  <span
                    aria-label="Перетащить этап"
                    className={styles.dragHandle}
                    draggable={!disabled}
                    onDragEnd={() => {
                      setDraggedIndex(undefined)
                      setDropIndex(undefined)
                    }}
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = 'move'
                      event.dataTransfer.setData('text/plain', String(index))
                      setDraggedIndex(index)
                      setDropIndex(index)
                    }}
                    role="button"
                    tabIndex={disabled ? -1 : 0}
                    title="Перетащить этап"
                  >
                    <GripVertical size={17} />
                  </span>
                  <strong>Этап {index + 1}</strong>
                </div>
                <div className={styles.actions}>
                  <Button
                    aria-label="Переместить этап выше"
                    disabled={disabled || index === 0}
                    onClick={() => move(index, -1)}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <ArrowUp size={16} />
                  </Button>
                  <Button
                    aria-label="Переместить этап ниже"
                    disabled={disabled || index === items.length - 1}
                    onClick={() => move(index, 1)}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <ArrowDown size={16} />
                  </Button>
                  <Button
                    aria-label="Удалить этап"
                    className={styles.deleteButton}
                    disabled={disabled}
                    onClick={() =>
                      onChange(items.filter((_, i) => i !== index))
                    }
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </div>

              <label>
                <span>Название</span>
                <input
                  disabled={disabled}
                  maxLength={255}
                  onChange={(event) =>
                    update(index, 'title', event.target.value)
                  }
                  placeholder="Например, подготовить прототип"
                  value={item.title}
                />
              </label>

              <label>
                <span>Описание</span>
                <textarea
                  disabled={disabled}
                  maxLength={10_000}
                  onChange={(event) =>
                    update(index, 'description', event.target.value)
                  }
                  placeholder="Что должно быть готово на этом этапе"
                  rows={2}
                  value={item.description ?? ''}
                />
              </label>
            </div>
          </li>
        ))}
      </ol>

      <button
        className={styles.addButton}
        disabled={disabled || items.length >= 100}
        onClick={() => onChange([...items, emptyMilestone()])}
        type="button"
      >
        <span aria-hidden="true">
          <Plus size={17} />
        </span>
        <span>
          <strong>Добавить следующий этап</strong>
          <small>Его можно будет переместить или удалить</small>
        </span>
      </button>
    </div>
  )
}
