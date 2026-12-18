# TRACE Gatling tests

## Happy path

Сценарий проверяет основной бизнес-процесс:

1. авторизация и синхронизация двух пользователей
2. создание проекта, команды, шаблона и задания
3. назначение задания команде
4. подача и принятие заявки
5. отправка результата с файлом
6. принятие результата и проверка статуса назначения
7. архивация и удаление созданного проекта

Для теста нужен отдельный конфиденциальный клиент Keycloak с включённым Direct Access Grants и два пользователя с ролью `USER`.

```bash
cp .env.example .env
# заполнить адреса, пароли и client secret
./gradlew gatlingRun --simulation org.example.trace.HappyPathSimulation
```

Каждый запуск создаёт данные с уникальными названиями. Проект и связанные с ним
данные удаляются в конце сценария, но созданный шаблон остаётся в базе.

## Нагрузочный тест

`LoadSimulation` проверяет основные операции чтения по требованиям `NFR-01`:

- 50 одновременно работающих пользователей
- 20 запросов в секунду
- продолжительность 5 минут
- p95 не больше 5 секунд
- не больше 1% неуспешных запросов

Сценарий запрашивает каталог проектов, проекты пользователя и его задания. Данные не изменяются.

Нагрузочные пользователи создаются через Keycloak Admin API. Завайбкоженный скрипт может сам
сгенерировать CSV со случайными паролями и создать пользователей из него. Это очень упрощает процесс :)

Добавьте в `.env` данные администратора Keycloak:

```env
KEYCLOAK_ADMIN_REALM=master
KEYCLOAK_ADMIN_CLIENT_ID=admin-cli
KEYCLOAK_ADMIN_USERNAME=admin
KEYCLOAK_ADMIN_PASSWORD=change-me
```

Для первого запуска:

```bash
python3 scripts/provision_load_users.py --generate 50
```

CSV будет создан в `src/gatling/resources/load-users.csv`. Он и `.env` не
попадают в Git. При повторном запуске скрипт читает существующий CSV, обновляет
пароли и проверяет роль `USER`:

```bash
python3 scripts/provision_load_users.py
```

При необходимости CSV можно создать или отредактировать вручную:

```bash
cp src/gatling/resources/load-users.csv.example \
  src/gatling/resources/load-users.csv
```

```csv
username,password
gatling-user-01,password
gatling-user-02,password
```

Отдельные пользователи нужны из-за ограничения в 100 запросов в минуту на один профиль. Количество строк должно быть не меньше `LOAD_USERS`.

Запуск:

```bash
./gradlew gatlingRun --simulation org.example.trace.LoadSimulation
```

Параметры `LOAD_USERS`, `LOAD_RPS` и `LOAD_DURATION_SECONDS` можно изменить в `.env`. Перед запуском против production необходимо отдельно согласовать нагрузку.
