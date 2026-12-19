# QuestForge

QuestForge — многопользовательская платформа для создания и прохождения RPG-приключений. Проект развивается как fullstack pet-проект с акцентом на backend-разработку, архитектуру и инженерные практики.

## Текущее состояние

Проект находится на этапе **Sprint 0 — Project Setup**.

Уже работают:

- Monorepo на pnpm workspace с приложениями `apps/api` и `apps/web`.
- Backend на NestJS: `GET /health` возвращает HTTP `200` и `{"status":"ok"}`.
- Frontend на React и Vite: проверка API по кнопке с состояниями ожидания, загрузки, успеха и ошибки.
- Dev proxy: запрос frontend `/api/health` пересылается в backend как `/health`.
- Unit- и e2e-тесты backend.
- Сборка и lint обоих приложений.
- Preview компонентов через React Buddy на отдельном порту.
- GitHub Actions для автоматических проверок.
- PostgreSQL 18 в Docker Compose с healthcheck и именованным volume.
- Prisma 7.10.1: схема User, миграции и генерация клиента.

Текущий health endpoint подтверждает доступность HTTP-приложения. Проверок базы данных и других зависимостей в нём пока нет.

## Технологии

| Область        | Уже подключено                      |
| -------------- | ----------------------------------- |
| Frontend       | React, TypeScript, Vite             |
| Backend        | Node.js, NestJS, TypeScript         |
| Проверки       | Vitest, Supertest, ESLint, Prettier |
| Workspace      | pnpm, общий lockfile                |
| Инструменты UI | React Buddy                         |

Планируемые технологии: Redis, Socket.IO, BullMQ, OpenAPI, TanStack Query, Redux Toolkit, Tailwind CSS, React Flow, Storybook. Их подключение выполняется отдельными задачами; этот список не означает, что они уже настроены.

Планируемые продуктовые возможности: авторизация и сессии, профили и друзья, чаты, игровые комнаты, конструктор персонажей, редактор квестов, серверный движок сценариев, инвентарь и уведомления.

Для локальной БД подключены PostgreSQL 18 и Docker Compose.

## Требования

- Node.js `24.20.0`, согласно корневому `engines.node`. При настройке проекта использовался Node.js `24.20.0`.
- pnpm `12.29.0`, согласно корневому `packageManager`.
- Git.
- Docker Desktop с запущенным Docker Engine в режиме Linux containers — для PostgreSQL.

React Buddy и WebStorm нужны только для соответствующих IDE-возможностей. Обычный запуск приложения выполняется из терминала.

Проверить версии:

```powershell
node --version
pnpm --version
git --version
docker --version
docker compose version
docker info
```

Если pnpm ещё не установлен:

```powershell
npm install --global pnpm@12.29.0
```

Поле `engines` описывает допустимую версию Node.js, но само не устанавливает и не переключает Node.js.

## Установка

После получения репозитория открой терминал в его корне и выполни:

```powershell
pnpm install --frozen-lockfile
```

Все приведённые ниже команды также выполняются из корня репозитория. При намеренном изменении зависимостей используй команды pnpm и коммить обновлённый `pnpm-lock.yaml` вместе с соответствующим `package.json`.

## Локальный запуск

### PostgreSQL

Для локальной БД используется PostgreSQL 18 в Docker Compose. Перед запуском открой Docker Desktop и дождись готовности Docker Engine. Конфигурация находится в [compose.yaml](compose.yaml).

После клонирования создай локальный файл окружения из шаблона, если его ещё нет:

```powershell
Copy-Item .env.example .env
```

В существующем рабочем окружении сохраняй свой .env. В нём задай локальные значения:

| Переменная        | Назначение              | Значение в шаблоне   |
| ----------------- | ----------------------- | -------------------- |
| POSTGRES_USER     | Пользователь PostgreSQL | questforge           |
| POSTGRES_PASSWORD | Пароль пользователя     | change-me-local-only |
| POSTGRES_DB       | Имя базы данных         | questforge           |

Замени пример пароля в .env своим локальным значением. Файл .env исключён из Git; .env.example хранится в репозитории как шаблон. Compose читает .env из корня проекта и передаёт переменные сервису через environment. Если обязательное значение отсутствует или пустое, проверка конфигурации завершится ошибкой.

Проверка конфигурации и запуск:

```powershell
docker compose config --quiet
docker compose up -d --wait postgres
docker compose ps
```

При первом запуске Docker скачает образ, создаст volume и инициализирует базу. Флаг -d оставляет контейнер работать в фоне; --wait ожидает успешной проверки готовности. Ожидаемый статус сервиса — healthy.

Healthcheck запускает pg_isready через TCP внутри контейнера. Он проверяет готовность PostgreSQL принимать подключения, но не подтверждает правильность пароля и выполнение SQL.

Параметры подключения из приложения, запущенного на Windows:

| Параметр | Значение                  |
| -------- | ------------------------- |
| Host     | 127.0.0.1                 |
| Port     | 5432                      |
| Database | POSTGRES_DB из .env       |
| User     | POSTGRES_USER из .env     |
| Password | POSTGRES_PASSWORD из .env |

Запись 127.0.0.1:5432:5432 публикует порт контейнера на локальном интерфейсе Windows. Имя postgres является адресом сервиса внутри сети Compose; для backend, запущенного на Windows, используется 127.0.0.1.

Для просмотра последних сообщений и открытия SQL-консоли с именами из шаблона:

```powershell
docker compose logs --tail 30 postgres
docker compose exec postgres psql -U questforge -d questforge
```

Если изменены POSTGRES_USER или POSTGRES_DB, подставь свои значения в команду psql. В консоли можно выполнить:

```sql
SELECT current_database(), current_user;
```

Выход из psql — команда \q. Это подключение внутри контейнера через Unix-сокет; оно не проверяет доступность порта и пароль при подключении с Windows.

Остановка базы:

```powershell
docker compose stop postgres
```

Повторный запуск выполняется той же командой docker compose up -d --wait postgres.

Именованный volume postgres_data подключён к /var/lib/postgresql. Для текущего проекта его имя в Docker — questforge_postgres_data. Он хранит файлы БД отдельно от контейнера, поэтому остановка и пересоздание контейнера сохраняют данные. Для PostgreSQL 18 используется именно этот путь монтирования.

docker compose down удаляет контейнеры и сеть проекта, сохраняя именованный volume. Команда docker compose down -v удаляет также volume вместе с данными БД.

POSTGRES_USER, POSTGRES_PASSWORD и POSTGRES_DB применяются для инициализации пустого хранилища. Изменение .env не меняет пользователя, пароль и базу в уже созданном PostgreSQL. Изменение основной версии образа требует отдельного плана обновления данных.

Схема Prisma и миграции настроены. PrismaModule подключён через UsersModule, PrismaService получает DATABASE_URL через ConfigService и управляет жизненным циклом клиента. UsersService выполняет чтение и создание пользователей через Prisma в PostgreSQL. HTTP-сценарии e2e используют SQL-фикстуры, а отдельный SQL-сценарий подтверждает подключение к тестовой БД. Маршрут /health не выполняет запрос к БД.

### Prisma: схема, миграции и генерация клиента

Prisma установлена в apps/api. Схема находится в apps/api/prisma/schema.prisma, конфигурация CLI — в apps/api/prisma.config.ts. Конфигурация явно загружает корневой .env независимо от текущей рабочей директории.

В .env.example добавлен DATABASE_URL. В локальном .env укажи строку подключения с фактическими именем пользователя, паролем и базой. Спецсимволы в компонентах URL должны быть закодированы. Изменение POSTGRES_PASSWORD в .env не меняет пароль уже инициализированного PostgreSQL.

После клонирования, установки зависимостей и настройки .env:

```powershell
docker compose up -d --wait postgres
pnpm --filter ./apps/api exec prisma validate
pnpm --filter ./apps/api exec prisma migrate deploy
pnpm --filter ./apps/api exec prisma generate
pnpm --filter ./apps/api exec prisma migrate status
```

migrate deploy применяет сохранённые в Git миграции. generate создаёт TypeScript-клиент из схемы и не изменяет структуру БД. Генерацию нужно повторять после изменения моделей или получения изменений схемы из другой ветки.

Для разработки новой миграции сначала измени schema.prisma, затем создай SQL для ревью:

```powershell
pnpm --filter ./apps/api exec prisma format
pnpm --filter ./apps/api exec prisma validate
pnpm --filter ./apps/api exec prisma migrate dev --name describe_change --create-only
```

После проверки созданного migration.sql примени миграцию и обнови клиент:

```powershell
pnpm --filter ./apps/api exec prisma migrate dev
pnpm --filter ./apps/api exec prisma generate
```

migrate dev использует дополнительную shadow database для проверки истории и обнаружения расхождений схемы. Локальный пользователь из Docker-образа имеет необходимые права. Эту команду используем для разработки; для применения готовых миграций используется migrate deploy.

В Git хранятся schema.prisma, prisma.config.ts, вся папка migrations и lockfile зависимостей. Уже применённые миграции сохраняем без изменений. В текущей истории первая миграция пустая, следующая создаёт таблицу users; обе уже применены.

Клиент генерируется в apps/api/src/generated/prisma. Каталог исключён из Git, ESLint и Prettier, но входит в сборку TypeScript. Сгенерированный код вручную не редактируется.

В GitHub Actions клиент генерируется перед проверками с техническим DATABASE_URL. Генерация не подключается к БД; проверка миграций и запросов к PostgreSQL в CI пока не настроена. pnpm-workspace.yaml явно разрешает установочные скрипты prisma и @prisma/engines.

Таблица users содержит UUID-первичный ключ с DEFAULT gen_random_uuid() и обязательный display_name. В Prisma поле называется displayName, имя столбца задано через @map. PrismaService зарегистрирован в PrismaModule и экспортируется в UsersModule. При инициализации вызывается $connect(), при закрытии приложения — $disconnect(). В main.ts включены shutdown hooks. Проверка реальным запросом user.findMany подтверждает доступ к БД; одна успешная инициализация клиента не заменяет проверку выполнения SQL. UsersService выполняет findMany, findUnique и create через внедрённый PrismaService. Новое приложение получает пользователей из той же БД после закрытия предыдущего экземпляра. Следующий этап — JWT и управление сессиями.

### E2E и тестовая база

E2E используют отдельную базу `questforge_test` в том же PostgreSQL. Рабочая база `questforge` хранит локальные данные приложения. Перед тестами PostgreSQL должен быть запущен:

```powershell
docker compose up -d --wait postgres
```

При первой подготовке окружения создай тестовую БД. Команда использует пользователя из шаблона; если база уже существует, повторять создание не нужно:

```powershell
docker compose exec postgres psql -U questforge -d questforge -c "CREATE DATABASE questforge_test OWNER questforge;"
```

Создай локальный файл окружения из шаблона, если его ещё нет:

```powershell
Copy-Item .env.test.example .env.test
```

В `.env.test` укажи действующий пароль пользователя PostgreSQL. Формат строки из шаблона:

```dotenv
DATABASE_URL="postgresql://questforge:change-me-local-only@127.0.0.1:5432/questforge_test?schema=public"
```

Замени пример пароля фактическим значением, сохранив имя базы `questforge_test`. Для пользователя `questforge` пароль одинаковый при подключении к рабочей и тестовой БД. В Git хранится только `.env.test.example`; локальный `.env.test` исключён.

Примени существующие миграции к тестовой БД и проверь статус:

```powershell
pnpm --filter ./apps/api exec node --import=./test/setup-e2e.ts ./node_modules/prisma/build/index.js migrate deploy
pnpm --filter ./apps/api exec node --import=./test/setup-e2e.ts ./node_modules/prisma/build/index.js migrate status
```

Здесь `node --import` сначала выполняет `test/setup-e2e.ts`: загружает `.env.test` и проверяет PostgreSQL URL с именем базы `questforge_test`. Затем запускается Prisma CLI, которому уже доступен тестовый `DATABASE_URL`. Обычная команда Prisma без этого setup-файла читает рабочий `.env` через `prisma.config.ts`.

Запуск из корня:

```powershell
pnpm run test:api:e2e
```

Тесты создают и закрывают собственное HTTP-приложение. Отдельно запускать backend не требуется. После клонирования также нужно сгенерировать Prisma Client командой из раздела Prisma.

Vitest выполняет setup до загрузки файлов тестов. Переменный `DATABASE_URL`, уже заданный в окружении процесса, имеет приоритет над `.env.test`. Это позволяет передавать реквизиты в CI; ошибочно выбранная рабочая база блокирует запуск.

Перед каждым тестом приложение получает `PrismaService` через DI и выполняет `SELECT current_database()`. Только при результате `questforge_test` разрешается `prisma.user.deleteMany()`. Удаляются строки таблицы `users`, её структура и история миграций сохраняются. После каждого теста приложение закрывается вместе с клиентом Prisma.

Все тесты начинают с пустой таблицы PostgreSQL; данные, нужные конкретному сценарию, создаются его фикстурами. HTTP-сценарии используют настоящие UUID и SQL-фикстуры: пользователи для чтения создаются через Prisma, а запись через POST сверяется с содержимым таблицы. Отдельно проверяются пустой список, поиск отсутствующего пользователя, некорректный UUID, клиентский id и лишние поля. Проверка сохранности закрывает приложение и создаёт новое без очистки данных внутри этого сценария. Порядок списка не считается частью HTTP-контракта. Отдельный SQL-тест подтверждает подключение к questforge_test.

В `vitest.config.e2e.ts` установлено `fileParallelism: false`, поскольку файлы используют общую тестовую БД и очищают её. Тесты внутри файлов также выполняются последовательно. Для этой БД запускай один процесс e2e за раз: настройка не координирует два независимых запуска из IDE и терминала.

Unit-тесты запускаются отдельно через `pnpm run test:api`. В GitHub Actions e2e с PostgreSQL пока не добавлены — это следующая задача CI.

### Backend

В первом терминале:

```powershell
pnpm run dev:api
```

Проверка: [http://localhost:3000/health](http://localhost:3000/health).

Ожидаемый ответ:

```json
{ "status": "ok" }
```

Маршрут `GET /` намеренно отсутствует и возвращает `404`.

### API пользователей

Пользователи хранятся в PostgreSQL через Prisma. Чтение и создание выполняются через UsersService; массив и генерация UUID в приложении удалены. Новому пользователю PostgreSQL назначает UUID по умолчанию.

| Запрос                                     | Результат                    |
| ------------------------------------------ | ---------------------------- |
| GET /users, таблица пуста                  | 200 и []                     |
| GET /users, записи есть                    | 200 и массив пользователей   |
| GET /users/:id, запись существует          | 200 и пользователь           |
| GET /users/:id, UUID корректен, записи нет | 404                          |
| GET /users/:id, UUID некорректен           | 400                          |
| POST /users с displayName и email          | 201 и созданный пользователь |

Пример тела POST:

```json
{ "displayName": "Следопыт", "email": "player@example.test" }
```

Ответ содержит id и displayName. В data для Prisma явно передаётся только displayName: клиентский id и остальные дополнительные поля игнорируются. Это сохраняет согласованный контракт, в том числе при некорректном клиентском id.

ParseUUIDPipe проверяет параметр id до вызова UsersService. Поиск ожидает асинхронный результат findUnique и преобразует отсутствие записи в HTTP 404. Порядок списка пока не задан контрактом.

Данные сохраняются после перезапуска backend. E2E проверяют запись через HTTP непосредственно в PostgreSQL, чтение SQL-фикстур через HTTP и повторное получение пользователя после закрытия и создания нового Nest-приложения. Отдельно проверена сохранность записи между двумя отдельными процессами backend.

Runtime-валидация выполняется через Zod и StandardSchemaValidationPipe. По текущему согласованному контракту POST /users требует displayName и email, но учебный метод сохраняет только displayName и создаёт пользователя без credentials. Для полноценной учётной записи используй POST /auth/signUp. Защита учебного endpoint будет добавлена вместе с сессиями.

### Регистрация и проверка пароля

Реализованы POST /auth/signUp и POST /auth/signIn. Пока это регистрация и проверка credentials: JWT, cookie и сессия при входе ещё не выдаются.

Тело регистрации:

```json
{
  "displayName": "Следопыт",
  "email": "player@example.test",
  "password": "QuestForgePassword123"
}
```

Имя обрезается по краям и должно быть непустым. Email обрезается по краям, приводится к нижнему регистру и проверяется на формат. Пароль — строка длиной от 15 до 128 символов; пробелы не удаляются, значение не обрезается.

Входная схема userSignUpSchema содержит password. В AuthorizationService PasswordHasher из @nestjs/authentication создаёт хеш, а UsersService сохраняет passwordHash. Схема signUpUserDbSchema описывает внутренние данные для БД и не применяется к входящему HTTP-паролю.

Успешная регистрация возвращает 201 и только id/displayName. В PostgreSQL сохраняются нормализованный email, хеш и createdAt. Дополнительные поля клиента, включая id и passwordHash, исключаются входной схемой. Существующие учебные пользователи могут иметь null в email/passwordHash и сохраняются миграцией credentials.

Повторная регистрация нормализованного email даёт 409, включая одновременные запросы: уникальность обеспечивает PostgreSQL. Преобразование ошибки Prisma P2002 выполняется только для ограничения users_email_key; другие ошибки не выдаются за занятый email. Форма метаданных проверена для текущих Prisma 7.10.1 и @prisma/adapter-pg.

Тело входа:

```json
{
  "email": "player@example.test",
  "password": "QuestForgePassword123"
}
```

При успехе POST /auth/signIn возвращает 201 и ID пользователя строкой. Неверный пароль, неизвестный email и пользователь без хеша получают одинаковый ответ 401. Некорректный ввод даёт 400. Проверка не создаёт сессию; защищённые маршруты, refresh и logout — следующий этап.

Публичные проекции /users, /users/:id и регистрации содержат только id/displayName. Email, passwordHash и внутренние поля БД в эти ответы не включаются.

E2E включают тот же StandardSchemaValidationPipe с transform: true, что подключён в main.ts. Проверяются нормализация, границы длины пароля и сохранение пробелов, верификация сохранённого хеша, отказ в неверном вводе, отсутствие credentials в ответах и конкурентная регистрация email. Unit-тесты сервиса проверяют точное преобразование ошибок хранилища.

### Frontend

Во втором терминале:

```powershell
pnpm run dev:web
```

Открой [http://127.0.0.1:5173/](http://127.0.0.1:5173/) и нажми «Проверить API».

Для проверки proxy отдельно от React открой [http://127.0.0.1:5173/api/health](http://127.0.0.1:5173/api/health).

Оба сервера должны оставаться запущенными. При остановленном backend повторная проверка API на странице должна показать ошибку.

### Порты и proxy

| Процесс                     | Адрес по умолчанию      | Назначение                        |
| --------------------------- | ----------------------- | --------------------------------- |
| NestJS                      | `http://localhost:3000` | Backend, маршрут `/health`        |
| Vite                        | `http://127.0.0.1:5173` | Обычное frontend-приложение       |
| Vite в режиме `ide-preview` | `http://127.0.0.1:5174` | Preview компонентов в React Buddy |

Frontend вызывает относительный URL `/api/health`. В `apps/web/vite.config.ts` proxy направляет запрос на `http://localhost:3000` и удаляет префикс `/api`.

Этот proxy относится к dev-серверу Vite. Маршрутизация API для production пока не настроена.

Frontend явно слушает IPv4 loopback `127.0.0.1`. Это устраняет обнаруженную при настройке проблему подключения к Vite, слушавшему только IPv6 `::1`. При занятом порте `strictPort` завершает запуск с ошибкой вместо автоматического выбора другого порта.

### Переменные окружения

Для PostgreSQL обязательны POSTGRES_USER, POSTGRES_PASSWORD и POSTGRES_DB из корневого .env. Для запуска api теперь также обязателен DATABASE_URL; обязательных переменных для web пока нет.

Backend читает `PORT` из окружения процесса, а при его отсутствии использует `3000`. Если порт backend меняется, нужно также изменить `server.proxy['/api'].target` в конфигурации Vite.

Backend загружает корневой `.env` через `ConfigModule.forRoot()` из `@nestjs/config`. Путь вычисляется относительно `app.module.ts` (после сборки — `dist/app.module.js`), поэтому сохраняется при запуске из разных рабочих каталогов. `ConfigService` доступен через DI во всех модулях благодаря `isGlobal: true`. Переменные окружения процесса имеют приоритет над значениями файла. Конфигурация Prisma CLI загружает тот же файл независимо от NestJS. Локальные `.env` и `.env.*` исключены из Git; правило для `.env.example` позволяет в дальнейшем хранить пример без секретов.

## React Buddy

Для preview используется установленный в WebStorm плагин React Buddy и пакет `@react-buddy/ide-toolbox`. Настройки IDE находятся в игнорируемой папке `.idea`, поэтому после клонирования preview нужно настроить локально.

Укажи в настройках React Buddy:

| Параметр     | Значение                 |
| ------------ | ------------------------ |
| Package.json | `apps/web/package.json`  |
| Script       | `dev:preview`            |
| URL          | `http://127.0.0.1:5174/` |

Обычно сервер preview запускает сам React Buddy. Для ручного диагностического запуска доступна команда:

```powershell
pnpm --filter ./apps/web run dev:preview
```

Для каждого режима достаточно одного процесса: обычный сервер работает на `5173`, preview — на `5174`. Если соответствующий процесс уже запущен, повторно выполнять его команду не требуется.

Скрипт preview использует `vite --mode ide-preview --port 5174 --strictPort`. В установленном Vite `8.4.2` проверка дублирующих процессов учитывает режим запуска; одного изменения порта для параллельного запуска недостаточно.

В `DevSupport` не задаётся `devmode={import.meta.env.DEV}`: это свойство принудительно заменяет обычное приложение деревом preview. Выбор режима оставлен механизму React Buddy.

Описание вспомогательных файлов: [apps/web/src/dev/README.md](apps/web/src/dev/README.md).

## Проверки

| Команда из корня        | Действие                                         |
| ----------------------- | ------------------------------------------------ |
| `pnpm run build:api`    | Сборка backend                                   |
| `pnpm run build:web`    | Проверка TypeScript и сборка frontend            |
| `pnpm run lint:api`     | Lint backend                                     |
| `pnpm run lint:web`     | Lint frontend                                    |
| `pnpm run test:api`     | Unit-тесты backend                               |
| `pnpm run test:api:e2e` | E2e-тесты backend через тестовое HTTP-приложение |

Для текущих e2e-тестов не требуется заранее запускать backend на порту `3000`: тесты создают и закрывают собственное приложение.

Frontend-тесты пока не настроены. Проверки CI настроены в .github/workflows/ci.yml.

## Кодстайл и импорты

Общие настройки: `eslint.config.mjs`, `.prettierrc.json` и `.editorconfig` в корне. ESLint проверяет код и запускает Prettier как правило с уровнем `error`. Oxlint заменён на ESLint.

Стиль: 2 пробела, одинарные кавычки JS/TS, точки с запятой, пробелы в фигурных скобках, trailingComma all и LF. `printWidth: 170` — ориентир переноса, а не строгий предел длины каждой строки.

Импорты исходников используют полный путь от src, включая имя файла:

```ts
import { UsersService } from '@api/users/users.service.js';
import App from '@web/App.tsx';
```

Относительные статические и динамические импорты запрещены ESLint. Backend сохраняет расширение .js для ESM. Алиасы заданы в tsconfig; Nest CLI преобразует их при сборке и в watch-режиме, Vite и Vitest разрешают через resolve.tsconfigPaths. Сам Node.js настройки paths не читает: backend собираем через nest build.

```powershell
pnpm run lint
pnpm run lint:fix
pnpm run format:check
pnpm run format
```

lint проверяет оба приложения, lint:fix исправляет доступные ESLint ошибки и оформление, format форматирует также JSON, CSS, YAML и Markdown. Импорты на алиасы заменяются вручную или средствами IDE.

В WebStorm включи **Settings → Languages & Frameworks → JavaScript → Code Quality Tools → ESLint → Automatic ESLint configuration** и, при желании, **Run eslint --fix on save**. Открывай корень workspace. Если диагностики нет, проверь инспекцию ESLint и использование корневого node_modules/eslint.

Инструменты ESLint используют корневой TypeScript 6, поддерживаемый typescript-eslint. Сборка каждого приложения использует его собственную версию TypeScript; frontend остаётся на TypeScript 7.

## Структура репозитория

```text
QuestForge/
├── apps/
│   ├── api/                 # NestJS-приложение
│   │   ├── src/             # Код и unit-тесты
│   │   └── test/            # E2e-тесты
│   └── web/                 # React-приложение
│       └── src/dev/         # Поддержка React Buddy
├── docs/
│   └── adr/                 # Архитектурные решения
├── packages/                # Место для будущих общих пакетов
├── compose.yaml             # Локальный PostgreSQL и его хранилище
├── .env.example             # Шаблон переменных окружения
├── package.json             # Версии инструментов и корневые команды
├── pnpm-workspace.yaml      # Шаблоны пакетов workspace
└── pnpm-lock.yaml           # Общий lockfile
```

В `packages` пока нет настроенных пакетов с собственным `package.json`. Пустые каталоги Git не сохраняет.

## Архитектурные решения

- [Индекс ADR и правила их ведения](docs/adr/README.md).
- [ADR-0001: Monorepo на pnpm workspace](docs/adr/0001-pnpm-workspace-monorepo.md).
- [ADR-0002: Модульный монолит на NestJS](docs/adr/0002-nestjs-modular-monolith.md).
- [ADR-0003: Единый кодстайл и алиасы импортов](docs/adr/0003-code-style-and-import-aliases.md).
- [ADR-0004: PostgreSQL и Prisma в backend](docs/adr/0004-postgresql-and-prisma.md).

## План разработки

[План до первого игрового сценария](docs/product-roadmap.md): цельные задачи от завершения Sprint 0 до регистрации, приключений, редактора и прохождения.

## Следующие задачи Sprint 0

- Добавить JWT, управление сессиями и политику доступа к /users.
- Добавить запуск e2e-тестов в GitHub Actions.

Критерий завершения Sprint 0: проект разворачивается по инструкции, проходит автоматические проверки в CI и запускается с базой данных. Регистрация пользователей — первая планируемая продуктовая задача следующего этапа.
