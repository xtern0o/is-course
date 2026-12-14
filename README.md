# TRACE

**Teamwork, Review & Assignment Coordination Environment**

> Курсовая работа по дисциплине "Информационные системы", 2026
> 
> **Авторы:** Карнажицкий М. Р., Ерохин Е. Г.

---

## Этапы разработки

### Этап 1 - Проектирование системы

**Спецификация:**
`Domain`; `FR`; `NFR`; `ERD`; `BPMN`; `C4`; `Use Cases`

**Документ:** [отчет](./docs/stage-1.pdf)

### Этап 2 - Даталогическая модель и проектирование модели данных

**Документ:** [отчет](./docs/is_course2.pdf)

### Этап 3 - Проектирование бизнес-логики

**Документ:** [отчет](./docs/is_course3.pdf)

---

## Документация

[Развёртывание TRACE на SpaceWeb с доменом и HTTPS](./trace-core/deploy/README.md)

### Переменные окружения

| параметр | значение по умолчанию | назначение |
|---|---|---|
| `POSTGRES_DB` | `trace` | имя базы данных postgres |
| `POSTGRES_USER` | `trace` | пользователь postgres |
| `POSTGRES_PASSWORD` | `trace-local` | пароль пользователя postgres |
| `POSTGRES_PORT` | `55432` | порт postgres на хосте |
| `KEYCLOAK_ADMIN_USERNAME` | `admin` | логин администратора keycloak |
| `KEYCLOAK_ADMIN_PASSWORD` | `admin-local` | пароль администратора keycloak |
| `KEYCLOAK_PORT` | `8180` | порт keycloak на хосте |
| `KEYCLOAK_ISSUER_URI` | `http://localhost:8180/realms/trace` | адрес issuer для проверки jwt |
| `KEYCLOAK_JWK_SET_URI` | `http://keycloak:8080/realms/trace/protocol/openid-connect/certs` | адрес ключей keycloak внутри docker-сети |
| `S3_ACCESS_KEY` | `trace` | access key для s3 |
| `S3_SECRET_KEY` | `trace-local` | secret key для s3 |
| `S3_BUCKET` | `trace-attachments` | бакет для вложений |
| `S3_REGION` | `us-east-1` | регион s3 |
| `S3_API_PORT` | `9000` | порт s3 api на хосте |
| `S3_CONSOLE_PORT` | `9001` | порт веб-консоли s3 |
| `BACKEND_PORT` | `8080` | порт backend на хосте |
