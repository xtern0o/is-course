import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  Code2,
  LoaderCircle,
  Search,
  SearchX,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import {
  type ProjectCatalogSort,
  type ProjectCatalogFilters,
} from '../../entities/project/api/project-api'
import { useProjectCatalog } from '../../entities/project/api/useProjectCatalog'
import {
  getProjectTypeLabel,
  isProjectType,
  type ProjectSummary,
  type ProjectType,
} from '../../entities/project/model/project'
import { cn } from '../../shared/lib/cn'
import { projectDemoData } from './project-demo-data'
import styles from './ProjectsCatalogPage.module.css'

const DEFAULT_SORT: ProjectCatalogSort = 'createdAt,desc'
const DEMO_PAGE_SIZE = 4

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

function isCatalogSort(value: string | null): value is ProjectCatalogSort {
  return (
    value === 'createdAt,desc' ||
    value === 'createdAt,asc' ||
    value === 'name,asc'
  )
}

export function ProjectsCatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const appliedQuery = searchParams.get('query')?.trim() ?? ''
  const typeParam = searchParams.get('type')
  const sortParam = searchParams.get('sort')
  const selectedType = isProjectType(typeParam) ? typeParam : undefined
  const selectedSort = isCatalogSort(sortParam) ? sortParam : DEFAULT_SORT
  const [searchValue, setSearchValue] = useState(appliedQuery)
  const [demoVisibleCount, setDemoVisibleCount] = useState(DEMO_PAGE_SIZE)

  const filters: ProjectCatalogFilters = {
    query: appliedQuery,
    type: selectedType,
    sort: selectedSort,
  }

  const catalog = useProjectCatalog(filters)
  const filtersApplied = Boolean(appliedQuery || selectedType)
  const loadedProjects =
    catalog.data?.pages.flatMap((page) => page.content) ?? []
  const showingDemo =
    import.meta.env.DEV &&
    !catalog.isPending &&
    !catalog.isError &&
    !filtersApplied &&
    loadedProjects.length === 0
  const projects = showingDemo
    ? projectDemoData.slice(0, demoVisibleCount)
    : loadedProjects
  const hasMoreProjects = showingDemo
    ? demoVisibleCount < projectDemoData.length
    : catalog.hasNextPage

  const updateSearchParams = (
    values: Partial<Record<'query' | 'type' | 'sort', string | undefined>>,
  ) => {
    const next = new URLSearchParams(searchParams)

    Object.entries(values).forEach(([key, value]) => {
      if (value && value !== DEFAULT_SORT) next.set(key, value)
      else next.delete(key)
    })

    setSearchParams(next, { replace: true })
  }

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    updateSearchParams({ query: searchValue.trim() || undefined })
  }

  const resetFilters = () => {
    setSearchValue('')
    setSearchParams({}, { replace: true })
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Каталог проектов</h1>
        <p>Активные учебные проекты и инициативы развития</p>
      </header>

      <section className={styles.toolbar} aria-label="Поиск и фильтры">
        <div className={styles.searchControl}>
          <span>Поиск</span>
          <form className={styles.searchForm} onSubmit={handleSearch}>
            <div className={styles.searchField}>
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                value={searchValue}
                maxLength={255}
                placeholder="Название или описание"
                aria-label="Поиск проектов"
                onChange={(event) => setSearchValue(event.target.value)}
              />
              {searchValue && (
                <button
                  type="button"
                  className={styles.clearSearch}
                  aria-label="Очистить поиск"
                  onClick={() => {
                    setSearchValue('')
                    updateSearchParams({ query: undefined })
                  }}
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <Button type="submit" variant="primary">
              Найти
            </Button>
          </form>
        </div>

        <label className={styles.selectField}>
          <span>Тип</span>
          <div>
            <select
              value={selectedType ?? ''}
              onChange={(event) =>
                updateSearchParams({
                  type: event.target.value || undefined,
                })
              }
            >
              <option value="">Все проекты</option>
              <option value="EDUCATIONAL">Учебные</option>
              <option value="DEVELOPMENT">Развитие</option>
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </div>
        </label>

        <label className={styles.selectField}>
          <span>Сортировка</span>
          <div>
            <select
              value={selectedSort}
              onChange={(event) =>
                updateSearchParams({ sort: event.target.value })
              }
            >
              <option value="createdAt,desc">Сначала новые</option>
              <option value="createdAt,asc">Сначала старые</option>
              <option value="name,asc">По названию</option>
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </div>
        </label>
      </section>

      <div className={styles.resultsHeader}>
        <p>
          {catalog.isPending
            ? 'Загружаем проекты'
            : catalog.isError && projects.length === 0
              ? 'Не удалось загрузить проекты'
              : showingDemo
                ? `Демо-проекты: ${projects.length} из ${projectDemoData.length}`
                : projects.length > 0
                  ? `Загружено: ${projects.length}`
                  : 'Проекты не найдены'}
        </p>
        {filtersApplied && (
          <button
            type="button"
            className={styles.resetFilters}
            onClick={resetFilters}
          >
            Сбросить фильтры
          </button>
        )}
      </div>

      {catalog.isPending && <ProjectListSkeleton />}

      {catalog.isError && projects.length === 0 && (
        <section className={styles.state} role="alert">
          <AlertCircle size={22} aria-hidden="true" />
          <h2>Не удалось загрузить каталог</h2>
          <p>Проверьте соединение и повторите запрос</p>
          <Button variant="secondary" onClick={() => void catalog.refetch()}>
            Повторить
          </Button>
        </section>
      )}

      {!catalog.isPending && !catalog.isError && projects.length === 0 && (
        <section className={styles.state}>
          <SearchX size={22} aria-hidden="true" />
          <h2>Ничего не найдено</h2>
          <p>Попробуйте изменить запрос или тип проекта</p>
          {filtersApplied && (
            <Button variant="secondary" onClick={resetFilters}>
              Очистить фильтры
            </Button>
          )}
        </section>
      )}

      {projects.length > 0 && (
        <section className={styles.list} aria-label="Проекты">
          {projects.map((project) => (
            <ProjectRow project={project} key={project.id} />
          ))}
        </section>
      )}

      {hasMoreProjects && (
        <div className={styles.loadMore}>
          <Button
            variant="secondary"
            disabled={catalog.isFetchingNextPage}
            onClick={() => {
              if (showingDemo) {
                setDemoVisibleCount((count) => count + DEMO_PAGE_SIZE)
                return
              }

              void catalog.fetchNextPage()
            }}
          >
            {catalog.isFetchingNextPage && (
              <LoaderCircle
                className={styles.spinner}
                size={16}
                aria-hidden="true"
              />
            )}
            {catalog.isFetchingNextPage ? 'Загружаем' : 'Показать ещё'}
          </Button>
        </div>
      )}
    </div>
  )
}

function ProjectRow({ project }: { project: ProjectSummary }) {
  const TypeIcon = project.type === 'EDUCATIONAL' ? BookOpen : Code2

  return (
    <Link className={styles.project} to={`/projects/${project.id}`}>
      <span
        className={cn(
          styles.projectIcon,
          project.type === 'EDUCATIONAL'
            ? styles.educationalIcon
            : styles.developmentIcon,
        )}
        aria-hidden="true"
      >
        <TypeIcon size={18} strokeWidth={1.9} />
      </span>

      <div className={styles.projectMain}>
        <h2>{project.name}</h2>
        <p>{project.description || 'Описание пока не добавлено'}</p>
      </div>

      <ProjectTypeBadge type={project.type} />

      <time dateTime={project.createdAt}>
        {dateFormatter.format(new Date(project.createdAt))}
      </time>
    </Link>
  )
}

function ProjectTypeBadge({ type }: { type: ProjectType }) {
  return (
    <span
      className={cn(
        styles.typeBadge,
        type === 'EDUCATIONAL' ? styles.educational : styles.development,
      )}
    >
      {getProjectTypeLabel(type)}
    </span>
  )
}

function ProjectListSkeleton() {
  return (
    <section
      className={styles.list}
      aria-busy="true"
      aria-label="Загрузка проектов"
    >
      {Array.from({ length: 6 }, (_, index) => (
        <div className={styles.skeletonRow} key={index}>
          <span className={styles.skeletonIcon} />
          <div>
            <span />
            <span />
          </div>
          <span />
          <span />
        </div>
      ))}
    </section>
  )
}
