import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CheckCircle2,
  FilePlus2,
  FileText,
  LoaderCircle,
  Send,
  X,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { assignmentKeys } from '../../../entities/assignment/api/useTeamAssignments'
import type { AssignmentStatus } from '../../../entities/assignment/model/assignment'
import { createSubmission } from '../../../entities/submission/api/submission-api'
import { submissionKeys } from '../../../entities/submission/api/useSubmissionHistory'
import { cn } from '../../../shared/lib/cn'
import styles from './SubmissionForm.module.css'

interface SubmissionFormProps {
  assignmentId: string
  status: AssignmentStatus
  available: boolean
  deadlinePassed: boolean
}

export function SubmissionForm({
  assignmentId,
  status,
  available,
  deadlinePassed,
}: SubmissionFormProps) {
  const queryClient = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [content, setContent] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [dragging, setDragging] = useState(false)
  const [submittedAttempt, setSubmittedAttempt] = useState<number | null>(null)

  const mutation = useMutation({
    mutationFn: () => createSubmission(assignmentId, content, files),
    onSuccess: (submission) => {
      setContent('')
      setFiles([])
      setSubmittedAttempt(submission.attemptNumber)
      void queryClient.invalidateQueries({
        queryKey: submissionKeys.history(assignmentId),
      })
      void queryClient.invalidateQueries({
        queryKey: assignmentKeys.all,
      })
    },
  })

  const addFiles = (nextFiles: File[]) => {
    setSubmittedAttempt(null)
    setFiles((current) => {
      const known = new Set(current.map(getFileKey))
      return [
        ...current,
        ...nextFiles.filter((file) => !known.has(getFileKey(file))),
      ]
    })
  }

  const canSubmit =
    available &&
    !mutation.isPending &&
    (content.trim().length > 0 || files.length > 0)

  if (!available) {
    return (
      <section className={styles.card}>
        <header className={styles.header}>
          <span className={styles.headerIcon}>
            <Send size={18} />
          </span>
          <div>
            <h2>Отправить результат</h2>
            <p>Новая попытка сейчас недоступна</p>
          </div>
        </header>
        <div className={styles.unavailable}>
          <AlertTriangle size={18} />
          <p>
            Сдавать результаты можно только пока проект находится в активной
            работе
          </p>
        </div>
      </section>
    )
  }

  return (
    <section className={styles.card}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <Send size={18} />
        </span>
        <div>
          <h2>Отправить результат</h2>
          <p>Текст, файлы или всё вместе</p>
        </div>
      </header>

      {deadlinePassed && (
        <div className={styles.deadlineWarning}>
          <AlertTriangle size={16} />
          <span>Дедлайн прошёл, но результат всё ещё можно отправить</span>
        </div>
      )}

      {status === 'SUBMITTED' && (
        <div className={styles.pendingNote}>
          Уже есть результат на проверке. Новая отправка станет отдельной
          попыткой
        </div>
      )}

      {submittedAttempt !== null && (
        <button
          className={styles.success}
          onClick={() => setSubmittedAttempt(null)}
          type="button"
        >
          <CheckCircle2 size={17} />
          <span>Попытка №{submittedAttempt} отправлена</span>
        </button>
      )}

      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault()
          if (canSubmit) mutation.mutate()
        }}
      >
        <label className={styles.textField}>
          <span>Комментарий к результату</span>
          <textarea
            maxLength={10_000}
            onChange={(event) => {
              setContent(event.target.value)
              setSubmittedAttempt(null)
            }}
            placeholder="Коротко опишите, что готово и на что стоит обратить внимание"
            rows={6}
            value={content}
          />
          <small>{content.length.toLocaleString('ru-RU')} / 10 000</small>
        </label>

        <div
          className={cn(styles.dropzone, dragging && styles.dragging)}
          onDragEnter={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={(event) => {
            if (event.currentTarget.contains(event.relatedTarget as Node))
              return
            setDragging(false)
          }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            addFiles([...event.dataTransfer.files])
          }}
        >
          <FilePlus2 size={20} />
          <div>
            <strong>Добавьте файлы</strong>
            <span>Перетащите сюда или выберите на устройстве</span>
          </div>
          <Button
            onClick={() => inputRef.current?.click()}
            size="small"
            type="button"
            variant="secondary"
          >
            Выбрать
          </Button>
          <input
            hidden
            multiple
            onChange={(event) => {
              addFiles([...(event.target.files ?? [])])
              event.target.value = ''
            }}
            ref={inputRef}
            type="file"
          />
        </div>

        {files.length > 0 && (
          <ul className={styles.files} aria-label="Выбранные файлы">
            {files.map((file) => (
              <li key={getFileKey(file)}>
                <FileText size={16} />
                <span>
                  <strong>{file.name}</strong>
                  <small>{formatFileSize(file.size)}</small>
                </span>
                <button
                  aria-label={`Убрать файл ${file.name}`}
                  onClick={() =>
                    setFiles((current) =>
                      current.filter(
                        (currentFile) =>
                          getFileKey(currentFile) !== getFileKey(file),
                      ),
                    )
                  }
                  type="button"
                >
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <Button
          className={styles.submit}
          disabled={!canSubmit}
          type="submit"
          variant="primary"
        >
          {mutation.isPending ? (
            <LoaderCircle className={styles.spinner} size={16} />
          ) : (
            <Send size={16} />
          )}
          {mutation.isPending ? 'Отправляем' : 'Отправить результат'}
        </Button>
      </form>
    </section>
  )
}

function getFileKey(file: File) {
  return `${file.name}:${file.size}:${file.lastModified}`
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`
}
