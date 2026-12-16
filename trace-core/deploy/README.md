# Развёртывание TRACE на SpaceWeb

## 1. Сервер и домен

Для учебного стенда с небольшим числом одновременных пользователей начните с VPS «Облако Экстра» (4 vCPU, 6 ГБ RAM, 60 ГБ NVMe). Если планируются регулярные сборки на сервере и много вложений, выберите «Облако Профи» (6 vCPU, 10 ГБ RAM, 120 ГБ NVMe). Для физического Dedicated подойдёт Intel Xeon E3-1270v3 с 16 ГБ RAM и 2 × 240 ГБ SSD. Проверьте наличие RAID 1 в выбранной конфигурации и включите резервное копирование вне сервера. Это ориентиры без замеров под вашей нагрузкой. Цены, доступность и стоимость резервного копирования уточните в корзине SpaceWeb. [Облачные VPS](https://sweb.ru/cloud/vps/) · [Выделенные серверы](https://sweb.ru/servers/)

При заказе выберите Ubuntu 24.04 LTS x86-64, публичный IPv4 и авторизацию по SSH-ключу. Панель хостинга и предустановленный веб-сервер для этого комплекта не нужны. Сохраните IP и имя пользователя, выданные в панели.

Далее `trace.example.ru` — адрес приложения, а `auth.trace.example.ru` — адрес входа в Keycloak. Вместо них можно взять корневой домен и поддомен, например `mytrace.ru` и `auth.mytrace.ru`. Оба имени направляются на один сервер.

В панели, которая управляет **авторитетной DNS-зоной** вашего домена, добавьте:

| Имя в зоне `example.ru` | Тип | Значение |
|---|---|---|
| `trace` | `A` | Публичный IPv4 сервера |
| `auth.trace` | `A` | Тот же IPv4 |

Для корневого домена запись создаётся с именем `@` или пустым именем в соответствии с интерфейсом панели. Домен можно зарегистрировать у SpaceWeb или у другого регистратора. Если DNS уже обслуживается другим провайдером, создайте записи там. Менять NS ради двух записей не требуется. Запись AAAA добавляйте только при наличии рабочего публичного IPv6. [Как добавить A-запись в SpaceWeb](https://help.sweb.ru/kak-privyazat6-domen-k-ip-adresu-svoego-servera_1277.html)

Проверка с Windows:

```powershell
Resolve-DnsName trace.example.ru -Type A
Resolve-DnsName auth.trace.example.ru -Type A
```

Для публичного запуска с автоматическим HTTPS подготовьте оба имени до первого включения Caddy. Свой купленный домен необязателен, если у вас уже есть право настроить два публичных DNS-имени в существующей зоне.

## 2. Подготовка Ubuntu

На Windows с установленным OpenSSH:

```powershell
ssh-keygen -t ed25519
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub
ssh USER@SERVER_IP
```

Добавьте в SpaceWeb только публичный ключ из файла `id_ed25519.pub`. Затем замените `USER` и `SERVER_IP` данными из панели. Если ключ уже существует, используйте его или выберите другое имя файла при генерации.

Установите Docker Engine и актуальный плагин Compose по [инструкции Docker для Ubuntu](https://docs.docker.com/engine/install/ubuntu/). Серверный файл использует тег `!reset`, поэтому используйте Compose v2.24.4 или новее. Установите Git и диагностические утилиты:

```bash
sudo apt update
sudo apt install -y git curl dnsutils ufw
sudo docker version
sudo docker compose version
```

Добавьте правила для TCP 80/443 в сетевом экране панели, если он включён. Для SSH оставьте TCP 22, по возможности только для своего IP. Если используете UFW на сервере, откройте SSH перед его включением. [Настройка firewall в SpaceWeb](https://help.sweb.ru/praktika-nastrojki-firewall-na-urovne-oblaka-i-servera_1589.html)

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

При нестандартном SSH-порте откройте фактический порт вместо правила OpenSSH. В состав деплоя входят отдельный PostgreSQL для Keycloak, PostgreSQL приложения, S3, Spring Boot и Caddy. Для работы сайта извне требуются публичные порты Caddy.

## 3. Перенос версии проекта на сервер

Выкладывайте конкретный коммит, в который попали редизайн, исправления и каталог `trace-core/deploy`. Обычное клонирование репозитория получает только опубликованные коммиты. Для закрытого репозитория настройте доступ сервера через ключ только для чтения.

```bash
mkdir -p ~/apps
cd ~/apps
git clone REPOSITORY_URL trace
cd trace
git checkout --detach COMMIT_SHA
cd trace-core
```

Если нужен запуск именно текущей незакоммиченной рабочей копии без публикации, из корня проекта в Windows создайте архив каталога `trace-core`:

```powershell
tar.exe -czf "$env:TEMP\trace-source.tar.gz" --exclude=.git --exclude=.env --exclude=.env.local --exclude=.env.production --exclude=.env.production.local --exclude=node_modules --exclude=dist --exclude=build --exclude=.gradle trace-core
scp "$env:TEMP\trace-source.tar.gz" USER@SERVER_IP:~/
```

Проверьте содержимое архива перед отправкой, если у вас есть дополнительные локальные файлы с секретами. На сервере распакуйте в новый каталог:

```bash
mkdir -p ~/apps/trace
tar -xzf ~/trace-source.tar.gz -C ~/apps/trace
cd ~/apps/trace/trace-core
```

## 4. Настройка и первый запуск

Из каталога `trace-core`:

```bash
umask 077
test -f .env.production || cp deploy/.env.example .env.production
chmod 600 .env.production
nano .env.production
```

Задайте **фактические DNS-имена без `https://` и путей** в `TRACE_DOMAIN` и `KEYCLOAK_DOMAIN`. Замените примеры в `POSTGRES_PASSWORD`, `KEYCLOAK_DB_PASSWORD`, `KEYCLOAK_ADMIN_PASSWORD` и `S3_SECRET_KEY` на отдельные случайные значения. Например, выполните `openssl rand -hex 24` отдельно для каждого пароля. Пароли в файле остаются на сервере. Другие параметры и имя Compose-проекта сохраняйте при последующих запусках.

Серверный образ Keycloak создаёт realm `trace` с адресом вашего сайта при первом запуске. Для входа в административную консоль по адресу `https://auth.trace.example.ru/admin/` используйте `KEYCLOAK_ADMIN_USERNAME` и `KEYCLOAK_ADMIN_PASSWORD` из файла окружения. Саморегистрация пользователей доступна. Для закрытого стенда отключите её в консоли Keycloak в `Realm settings → Login → User registration` и создайте пользователей в разделе `Users`.

```bash
sudo docker compose --env-file .env.production -f docker-compose.yml -f deploy/compose.production.yml config --quiet
sudo docker compose --env-file .env.production -f docker-compose.yml -f deploy/compose.production.yml up -d --build
sudo docker compose --env-file .env.production -f docker-compose.yml -f deploy/compose.production.yml ps -a
```

Бэкенд и фронтенд собираются в Docker. Первая сборка может занять несколько минут. Caddy получает сертификаты автоматически после того, как оба DNS-имени указывают на сервер и проверка доступности по 80/443 проходит. [Автоматический HTTPS в Caddy](https://caddyserver.com/docs/automatic-https)

`s3-init` штатно завершается с кодом 0. Для проверки сервисов используй ту же пару Compose-файлов и тот же файл окружения:

```bash
sudo docker compose --env-file .env.production -f docker-compose.yml -f deploy/compose.production.yml logs --tail=100 frontend keycloak backend
curl -fsS https://trace.example.ru/silent-check-sso.html
curl -fsS https://auth.trace.example.ru/realms/trace/.well-known/openid-configuration
```

В OIDC discovery поле `issuer` должно быть равно `https://auth.trace.example.ru/realms/trace`. Проверь приложение с внешней сети, например с телефона через мобильный интернет. Открой сайт, зарегистрируй тестовую учётную запись, войди, обнови вложенный маршрут и проверь загрузку и скачивание файла из задания. Дополнительно открой форму параметров в двух вкладках и убедись, что изменение отображается без перезагрузки.

Для проверки проблем с сертификатами сравни вывод `dig +short trace.example.ru A` и `dig +short auth.trace.example.ru A` с адресом сервера и посмотри логи `frontend`. Ошибка входа `invalid_redirect_uri` указывает на несоответствие адреса сайта настройкам клиента `trace-web`. Проверь оба домена в `.env.production` и realm в Keycloak.

## 5. Обновления и защита данных

Перед обновлением создай резервную копию обеих баз PostgreSQL и данных S3. Храни хотя бы одну копию вне сервера. Для учебного проекта простой вариант — остановить сервисы на время согласованного снимка всех дисков или томов и затем снова запустить их. Сохрани серверный `.env.production` отдельно с ограниченным доступом и проверь процедуру восстановления. Учитывай также том Caddy с сертификатами.

При обновлении через Git из корня клона получи новый SHA, затем повтори сборку:

```bash
git fetch --prune
git checkout --detach NEW_COMMIT_SHA
cd trace-core
sudo docker compose --env-file .env.production -f docker-compose.yml -f deploy/compose.production.yml up -d --build
```

Для остановки используй ту же команду Compose с `stop` вместо `up -d --build`. Не добавляй `-v` к `down`, если нужно сохранить данные. Изменение пароля в `.env.production` само по себе не меняет пароль уже существующей роли PostgreSQL, а смена имени проекта Compose подключает другие тома.

При смене домена у уже работающего стенда сначала настрой новые DNS-записи. Обнови `TRACE_DOMAIN` и `KEYCLOAK_DOMAIN`, затем в существующем realm обнови клиент `trace-web`: адрес возврата, web origin и адрес выхода. Импорт при запуске не перезаписывает существующий realm. Пересобери комплект и проверь вход и оба HTTPS-адреса.
