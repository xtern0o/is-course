import {
  AlertCircle,
  ArrowRight,
  FileText,
  LayoutTemplate,
  LoaderCircle,
  Plus,
  RefreshCw,
  SearchX,
  UserRound,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import type { TaskTemplateScope } from '../../entities/task-template/api/task-template-api'
import { useTaskTemplates } from '../../entities/task-template/api/useTaskTemplates'
import type { TaskTemplateSummary } from '../../entities/task-template/model/task-template'
import { getUserInitials } from '../../entities/user/model/user'
import { cn } from '../../shared/lib/cn'
import styles from './TaskTemplatesCatalogPage.module.css'

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function TaskTemplatesCatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const scope: TaskTemplateScope =
    searchParams.get('scope') === 'mine' ? 'mine' : 'available'
  const templatesQuery = useTaskTemplates(scope)
  const templates = useMemo(
    () => templatesQuery.data?.pages.flatMap(({ content }) => content) ?? [],
    [templatesQuery.data?.pages],
  )

  const changeScope = (nextScope: TaskTemplateScope) => {
    setSearchParams(nextScope === 'mine' ? { scope: 'mine' } : {}, {
      replace: true,
    })
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Шаблоны заданий</h1>
          <p>Переиспользуемые требования к результату и параметры для команд</p>
        </div>
        <Button asChild variant="primary">
          <Link to="/task-templates/new">
            <Plus size={16} />
            Создать шаблон
          </Link>
        </Button>
      </header>

      <nav className={styles.tabs} aria-label="Разделы шаблонов">
        <button
          aria-current={scope === 'available' ? 'page' : undefined}
          className={cn(styles.tab, scope === 'available' && styles.activeTab)}
          onClick={() => changeScope('available')}
          type="button"
        >
          <LayoutTemplate size={16} />
          Каталог
        </button>
        <button
          aria-current={scope === 'mine' ? 'page' : undefined}
          className={cn(styles.tab, scope === 'mine' && styles.activeTab)}
          onClick={() => changeScope('mine')}
          type="button"
        >
          <UserRound size={16} />
          Мои шаблоны
        </button>
      </nav>

      <div className={styles.resultsHeader}>
        <p>
          {templatesQuery.isPending
            ? 'Загружаем шаблоны'
            : templates.length > 0
              ? `Загружено: ${templates.length}`
              : scope === 'mine'
                ? 'У вас пока нет шаблонов'
                : 'Шаблоны не найдены'}
        </p>
        <span>
          {scope === 'mine'
            ? 'Только созданные вами'
            : 'Доступны для новых заданий'}
        </span>
      </div>

      {templatesQuery.isPending && <TemplateListSkeleton />}

      {templatesQuery.isError && templates.length === 0 && (
        <CatalogState
          description="Проверьте соединение и повторите запрос"
          icon={AlertCircle}
          title="Не удалось загрузить шаблоны"
          onRetry={() => void templatesQuery.refetch()}
        />
      )}

      {!templatesQuery.isPending &&
        !templatesQuery.isError &&
        templates.length === 0 && (
          <CatalogState
            description={
              scope === 'mine'
                ? 'Создайте первый шаблон с ожидаемым результатом и параметрами'
                : 'Новые шаблоны появятся здесь после создания'
            }
            icon={SearchX}
            title={
              scope === 'mine'
                ? 'Вы ещё не создавали шаблоны'
                : 'Каталог пока пуст'
            }
          >
            {scope === 'mine' && (
              <Button asChild variant="secondary">
                <Link to="/task-templates/new">
                  <Plus size={16} />
                  Создать шаблон
                </Link>
              </Button>
            )}
          </CatalogState>
        )}

      {templates.length > 0 && (
        <section className={styles.list} aria-label="Шаблоны заданий">
          {templates.map((template) => (
            <TemplateRow key={template.id} template={template} />
          ))}
        </section>
      )}

      {templatesQuery.hasNextPage && (
        <div className={styles.loadMore}>
          <Button
            disabled={templatesQuery.isFetchingNextPage}
            onClick={() => void templatesQuery.fetchNextPage()}
            variant="secondary"
          >
            {templatesQuery.isFetchingNextPage && (
              <LoaderCircle className={styles.spinner} size={16} />
            )}
            {templatesQuery.isFetchingNextPage ? 'Загружаем' : 'Показать ещё'}
          </Button>
        </div>
      )}
    </div>
  )
}

function TemplateRow({ template }: { template: TaskTemplateSummary }) {
  return (
    <Link className={styles.template} to={`/task-templates/${template.id}`}>
      <span className={styles.templateIcon} aria-hidden="true">
        <FileText size={18} strokeWidth={1.9} />
      </span>
      <span className={styles.templateMain}>
        <strong>{template.title}</strong>
        <span>{template.description || 'Описание пока не добавлено'}</span>
      </span>
      <span className={styles.expectedResult}>
        <small>Ожидаемый результат</small>
        <span>{template.expectedResult || 'Не указан'}</span>
      </span>
      <span className={styles.author}>
        <span aria-hidden="true">{getUserInitials(template.createdBy)}</span>
        <span>
          <strong>{template.createdBy.displayName}</strong>
          <small>{dateFormatter.format(new Date(template.createdAt))}</small>
        </span>
      </span>
      <ArrowRight className={styles.arrow} size={16} aria-hidden="true" />
    </Link>
  )
}

function CatalogState({
  icon: Icon,
  title,
  description,
  onRetry,
  children,
}: {
  icon: typeof SearchX
  title: string
  description: string
  onRetry?: () => void
  children?: React.ReactNode
}) {
  return (
    <section className={styles.state} role={onRetry ? 'alert' : undefined}>
      <Icon size={22} />
      <h2>{title}</h2>
      <p>{description}</p>
      {onRetry ? (
        <Button onClick={onRetry} variant="secondary">
          <RefreshCw size={16} />
          Повторить
        </Button>
      ) : (
        children
      )}
    </section>
  )
}

function TemplateListSkeleton() {
  return (
    <div className={styles.skeleton} aria-busy="true">
      {Array.from({ length: 5 }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  )
}
