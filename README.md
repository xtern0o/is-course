# TRACE

**Teamwork, Review & Assignment Coordination Environment**

> Курсовая работа по дисциплине «Информационные системы», 2026
>
> **Авторы:** Карнажицкий М. Р., Ерохин Е. Г.

---

## О проекте

TRACE помогает организовать работу учебных и проектных команд в одном месте: собрать участников, распределить задания, принять результаты и сохранить историю работы.

## Стек

| часть системы | технологии |
|---|---|
| Backend | Kotlin, Spring Boot, Spring Web, Spring Data JPA, Actuator |
| База данных | PostgreSQL, Liquibase |
| Frontend | React, TypeScript, Vite, TanStack Query, React Router, React Hook Form, Zod, CSS Modules |
| Security | Keycloak, OAuth 2.0, OpenID Connect, JWT, Spring Security Resource Server |
| API и realtime | REST, OpenAPI / Swagger UI, Server-Sent Events |
| Файлы | S3-совместимое хранилище, Spring Cloud AWS |
| Инфраструктура | Docker Compose, Caddy, healthchecks |
| Тестирование | JUnit, Gatling |

## Основные возможности

### Структура проекта

```text
Project
+-- Milestones
+-- Teams
|   +-- Members
|   +-- Captains
|   +-- Assignments
+-- Tasks
+-- Applications
```

Проект может быть учебным или предназначенным для разработки. Управляющий задаёт цель, собирает этапы, создаёт команды и следит за общим прогрессом.

Жизненный цикл проекта:

```mermaid
flowchart LR
    draft[DRAFT]
    active[ACTIVE]
    completed[COMPLETED]
    archived[ARCHIVED]

    draft -->|activate| active
    draft -->|archive| archived
    active -->|complete| completed
    active -->|archive| archived
    completed -->|archive| archived
    archived -->|activate| active
```

### Команды и права

Пользователь может состоять в нескольких командах и выполнять разные функции в разных проектах:

- управляющий отвечает за проект целиком
- капитан работает с участниками, заявками и объявлениями своей команды
- участник выполняет назначенные команде задания

В команду можно вступить через заявку с сопроводительным письмом. Управляющий или капитан принимает её либо отклоняет с комментарием.

### Шаблоны, задания и назначения

Шаблон описывает ожидаемый результат и параметры будущего задания. На его основе создаётся задание, которое затем назначается одной или нескольким командам.

```text
TaskTemplate
+-- Expected result
+-- Parameters
        |
        v
      Task
        |
        +-- Assignment -> Team A -> Parameter values A
        +-- Assignment -> Team B -> Parameter values B
        +-- Assignment -> Team C -> Parameter values C
```

Так одно задание остаётся общим для проекта, а каждая команда получает собственное назначение и значения параметров.

Задание поддерживает:

- командный или индивидуальный режим выполнения
- необязательный дедлайн
- отдельные параметры для каждой команды
- отметку о сдаче после дедлайна
- отзыв назначения управляющим

### Сдача и проверка

Участник отправляет текстовый результат и до десяти файлов. Каждая отправка создаёт новую попытку, поэтому предыдущие версии не теряются.

```text
Assignment
    |
    v
Submission attempt
    |
    v
Review
+-- Accepted -> Completed
+-- Rework  -> New submission attempt
```

Проверяющий может принять работу или вернуть её на доработку с комментарием. Управляющий проверяет задания проекта, капитан - задания своей команды, кроме собственной сдачи.

В командном режиме назначение завершается после принятия общего результата. В индивидуальном режиме результат должен быть принят у каждого участника.

Sequence-диаграма работы распределенной saga-транзакции и ее компенсации при отправке файла в приложении к заданию. Скриншот прямо из [отчёта](./docs/is_course3.pdf)

![saga sequence](img/image.png)

### Обсуждения и объявления

- комментарии привязываются к попытке сдачи или проверке
- история обсуждения остаётся рядом с соответствующим результатом
- управляющий и капитаны могут публиковать объявления команды
- участники получают обновления без перезагрузки страницы

### Авторизация и хранение данных

- Keycloak отвечает за вход и роли `USER` и `ADMIN`
- права управляющего, капитана и участника определяются внутри проекта
- postgres хранит основные данные и историю операций
- S3 хранит вложения к попыткам сдачи
- SSE сообщает frontend об изменениях
- главная страница собирает задания, дедлайны, доработки и очередь проверки

---

## Этапы разработки

### Этап 1 - проектирование системы

Спецификация предметной области, функциональные и нефункциональные требования, ERD, BPMN, C4 и Use Cases.

[Отчёт по первому этапу](./docs/is_course1.pdf)

### Этап 2 - проектирование модели данных

Даталогическая модель, ограничения, функции и триггеры базы данных.

[Отчёт по второму этапу](./docs/is_course2.pdf)

### Этап 3 - реализация backend

Уровень хранения, бизнес-логика, REST API и интеграция с внешними сервисами.

[Отчёт по третьему этапу](./docs/is_course3.pdf)

### Этап 4 - реализация frontend + **полный отчет по всем этапам**

Уровень представления, UX

[Отчёт по всем этапам](./docs/is_course4.pdf)

---

## Документация

- [Backend](./trace-core/backend-v2/README.md)
- [Развёртывание на сервере](./trace-core/deploy/README.md)
- [Интеграционное и нагрузочное тестирование](./trace-core/gatling-tests/README.md)
- [Отчёт о нагрузочном тестировании](./trace-core/gatling-tests/REPORT.md)

### Переменные окружения

Для локального запуска используется `trace-core/.env`. Его можно создать из [`trace-core/.env.example`](./trace-core/.env.example). Production-переменные и обязательные секреты описаны в [инструкции по развёртыванию](./trace-core/deploy/README.md).

| параметр | значение по умолчанию | назначение |
|---|---|---|
| `POSTGRES_DB` | `trace` | имя базы данных postgres |
| `POSTGRES_USER` | `trace` | пользователь postgres |
| `POSTGRES_PASSWORD` | `trace-local` | пароль пользователя postgres |
| `POSTGRES_PORT` | `55432` | локальный порт postgres |
| `KEYCLOAK_ADMIN_USERNAME` | `admin` | логин администратора keycloak |
| `KEYCLOAK_ADMIN_PASSWORD` | `admin-local` | пароль администратора keycloak |
| `KEYCLOAK_PORT` | `8180` | локальный порт keycloak |
| `KEYCLOAK_ISSUER_URI` | `http://localhost:8180/realms/trace` | ожидаемый issuer токенов |
| `KEYCLOAK_JWK_SET_URI` | `http://keycloak:8080/realms/trace/protocol/openid-connect/certs` | адрес ключей для проверки jwt внутри docker-сети |
| `S3_ACCESS_KEY` | `trace` | ключ доступа к s3 |
| `S3_SECRET_KEY` | `trace-local` | секретный ключ s3 |
| `S3_BUCKET` | `trace-attachments` | бакет для вложений |
| `S3_REGION` | `us-east-1` | регион s3 |
| `S3_API_PORT` | `9000` | локальный порт s3 api |
| `S3_CONSOLE_PORT` | `9001` | локальный порт веб-консоли s3 |
| `BACKEND_PORT` | `8080` | локальный порт backend |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | разрешённые источники запросов к backend |
| `RATE_LIMIT_REQUESTS_PER_MINUTE` | `100` | лимит запросов от одного пользователя или ip за минуту |
