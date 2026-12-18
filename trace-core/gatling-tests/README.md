# TRACE Gatling tests

## Сценарии

### Happy path

`HappyPathSimulation` проверяет основной бизнес-процесс:

1. авторизация и синхронизация двух пользователей
2. создание проекта, команды, шаблона и задания
3. назначение задания команде
4. подача и принятие заявки
5. отправка результата с файлом
6. принятие результата и проверка статуса назначения
7. архивация и удаление проекта
8. удаление созданного шаблона

После успешного сценария проект, его связанные данные и тестовый шаблон удаляются. Тестовые пользователи остаются в Keycloak и backend.

Запуск:

```bash
./gradlew gatlingRun --simulation org.example.trace.HappyPathSimulation
```

### Нагрузочный тест

`LoadSimulation` проверяет основные операции чтения:

- каталог проектов
- проекты текущего пользователя
- текущие задания

По умолчанию используются 50 пользователей, нагрузка 20 запросов в секунду и длительность 5 минут. Сценарий не создаёт бизнес-данные, но при первом входе синхронизирует профили пользователей с backend.

Подробные результаты последнего запуска находятся в [REPORT.md](./REPORT.md).

Запуск:

```bash
./gradlew gatlingRun --simulation org.example.trace.LoadSimulation
```

Перед запуском против production нагрузку нужно согласовать. Для контрольного прогона с небольшим запасом над требованием можно установить `LOAD_RPS=21`.

## Настройка окружения

```bash
cp .env.example .env
```

| Переменная | Пример или значение по умолчанию | Назначение |
|---|---|---|
| `BASE_URL` | `https://trace-edu.ru` | адрес backend |
| `KEYCLOAK_URL` | `https://auth.trace-edu.ru` | адрес Keycloak |
| `KEYCLOAK_REALM` | `trace` | realm приложения |
| `KEYCLOAK_CLIENT_ID` | `trace-load-test` | конфиденциальный клиент для тестов |
| `KEYCLOAK_CLIENT_SECRET` | без значения | secret клиента |
| `KEYCLOAK_ADMIN_REALM` | `master` | realm администратора |
| `KEYCLOAK_ADMIN_CLIENT_ID` | `admin-cli` | клиент Admin API |
| `KEYCLOAK_ADMIN_USERNAME` | без значения | логин администратора для provisioning |
| `KEYCLOAK_ADMIN_PASSWORD` | без значения | пароль администратора для provisioning |
| `KEYCLOAK_LOAD_ROLE` | `USER` | роль нагрузочных пользователей |
| `MANAGER_USERNAME` | `gatling-manager` | управляющий для Happy Path |
| `MANAGER_PASSWORD` | без значения | пароль управляющего |
| `MEMBER_USERNAME` | `gatling-member` | участник для Happy Path |
| `MEMBER_PASSWORD` | без значения | пароль участника |
| `LOAD_USERS` | `50` | число одновременных пользователей |
| `LOAD_RPS` | `20` | подаваемая нагрузка в запросах в секунду |
| `LOAD_DURATION_SECONDS` | `300` | длительность основной нагрузки |

`.env`, CSV с паролями и отчёты сборки не должны попадать в Git.

## Нагрузочные пользователи

Скрипт может создать CSV со случайными паролями и зарегистрировать пользователей через Keycloak Admin API:

```bash
python3 scripts/provision_load_users.py \
  --generate 50 \
  --batch-size 5 \
  --batch-delay 8 \
  --retries 3
```

Если CSV уже существует, `--generate` указывать не нужно:

```bash
python3 scripts/provision_load_users.py \
  --batch-size 5 \
  --batch-delay 8 \
  --retries 3
```

Скрипт обновляет существующих пользователей, поэтому повторный запуск безопасен. CSV хранится в `src/gatling/resources/load-users.csv` и не попадает в Git. Число строк в нём должно быть не меньше `LOAD_USERS`.

Тестовые пользователи автоматически не удаляются. Они нужны для повторных запусков и не содержат рабочих данных.
