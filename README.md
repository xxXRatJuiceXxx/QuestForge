# QuestForge

QuestForge — многопользовательская платформа для создания и прохождения RPG-приключений. Проект развивается как fullstack pet-проект с акцентом на backend-разработку, архитектуру и инженерные практики.

## Текущее состояние

Backend поддерживает регистрацию, сессии, CRUD приключений, сохранение черновика, публикацию версии и прохождение линейного сценария. Во frontend доступны вход, регистрация, профиль и управление собственными приключениями.

Уже работают:

- Monorepo на pnpm workspace с приложениями `apps/api` и `apps/web`.
- Backend на NestJS: `GET /health` возвращает HTTP `200` и `{"status":"ok"}`.
- Frontend на React и Vite: формы регистрации и входа, восстановление сессии, защищённая страница профиля и выход.
- React Router, React Hook Form и Zod; TanStack Query для списка и создания приключений.
- Dev proxy: запрос frontend `/api/health` пересылается в backend как `/health`.
- Unit- и e2e-тесты backend; frontend-тесты HTTP-клиента, схем, форм и маршрутизации на Vitest и React Testing Library.
- Сборка и lint обоих приложений.
- Preview компонентов через React Buddy на отдельном порту.
- GitHub Actions для автоматических проверок.
- PostgreSQL 18 в Docker Compose с healthcheck и именованным volume.
- Prisma 7.10.1: пользователи, сессии, refresh-токены и приключения; миграции и генерация клиента.
- Регистрация, вход, обновление токенов и выход; управление сессиями в PostgreSQL.
- Защищённый CRUD приключений с проверкой владельца, Zod-валидацией и e2e-тестами.

Текущий health endpoint подтверждает доступность HTTP-приложения. Проверок базы данных и других зависимостей в нём пока нет.

## Технологии

| Область        | Уже подключено                                                              |
| -------------- | --------------------------------------------------------------------------- |
| Frontend       | React, TypeScript, Vite, React Router, React Hook Form, Zod, TanStack Query |
| Backend        | Node.js, NestJS, TypeScript                                                 |
| Проверки       | Vitest, Supertest, ESLint, Prettier                                         |
| Workspace      | pnpm, общий lockfile                                                        |
| Инструменты UI | React Buddy                                                                 |

Планируемые технологии: Redis, Socket.IO, BullMQ, OpenAPI, Redux Toolkit, Tailwind CSS, React Flow, Storybook. Их подключение выполняется отдельными задачами; этот список не означает, что они уже настроены.

Планируемые продуктовые возможности: интерфейс авторизации и приключений, профили и друзья, чаты, игровые комнаты, конструктор персонажей, редактор квестов, серверный движок сценариев, инвентарь и уведомления.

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
pnpm build:core
```

API и web импортируют общую схему черновика и типы из собранного пакета `@questforge/adventure-core`. После изменений в пакете пересобери его или держи `pnpm dev:core` в отдельном терминале.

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

В GitHub Actions клиент генерируется перед проверками. Генерация не подключается к БД. Для e2e настроен сервис PostgreSQL 16 с базой questforge_test; CI применяет миграции перед тестами. Локально используется PostgreSQL 18. pnpm-workspace.yaml явно разрешает установочные скрипты prisma и @prisma/engines.

Таблица users содержит UUID-первичный ключ с DEFAULT gen_random_uuid() и обязательный display_name. В Prisma поле называется displayName, имя столбца задано через @map. PrismaService зарегистрирован в PrismaModule и экспортируется в UsersModule. При инициализации вызывается $connect(), при закрытии приложения — $disconnect(). В main.ts включены shutdown hooks. Проверка реальным запросом user.findMany подтверждает доступ к БД; одна успешная инициализация клиента не заменяет проверку выполнения SQL. UsersService выполняет findMany, findUnique и create через внедрённый PrismaService. Новое приложение получает пользователей из той же БД после закрытия предыдущего экземпляра. JWT и управление сессиями реализованы; следующий этап — интерфейс авторизации и приключений.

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

Перед очисткой данных e2e проверяют `SELECT current_database()` и разрешают её только для `questforge_test`. Фикстуры пользователей, сессий и приключений создаются в PostgreSQL; проверки выполняются через настоящее Nest-приложение с аутентификацией и валидацией. В тестах приключений сначала удаляются приключения, затем пользователи: связь владельца использует `ON DELETE SET NULL`. Таблицы и история миграций сохраняются. Созданные тестами приложения закрываются вместе с клиентами Prisma.

Набор e2e покрывает регистрацию, вход, JWT и ротацию refresh-токенов, отзыв сессий, защищённое чтение пользователей и CRUD приключений. Для приключений проверяются владельцы, частичные обновления, сортировка, подмена служебных полей, некорректный ввод и отсутствие аутентификации.

В `vitest.config.e2e.ts` установлено `fileParallelism: false`, поскольку файлы используют общую тестовую БД и очищают её. Тесты внутри файлов также выполняются последовательно. Для этой БД запускай один процесс e2e за раз: настройка не координирует два независимых запуска из IDE и терминала.

Unit-тесты запускаются отдельно через `pnpm run test:api`. GitHub Actions запускает unit и e2e с PostgreSQL.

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

Маршрут `GET /` не зарегистрирован. Для проверки доступности используется публичный `GET /health`.

### API пользователей

Защищённые маршруты требуют заголовок `Authorization: Bearer <accessToken>`:

| Запрос         | Результат                                                         |
| -------------- | ----------------------------------------------------------------- |
| GET /users     | 200 и массив пользователей, включая пустой список                 |
| GET /users/:id | 200 и пользователь; 404 при отсутствии; 400 при некорректном UUID |

Публичная проекция пользователя содержит только `id` и `displayName`. Email и хеш пароля не возвращаются. Без действительной аутентификации — 401. Учебный `POST /users` удалён; регистрация выполняется через `POST /auth/signUp`.

### Регистрация, авторизация и сессии

Регистрация создаёт учётную запись; вход выдаёт access JWT и устанавливает refresh-cookie. Сессии и хеши refresh-токенов хранятся в PostgreSQL.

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

При успехе `POST /auth/signIn` возвращает 201 и `{ accessToken, expiresIn: 900 }`. Неверный пароль, неизвестный email и пользователь без хеша получают одинаковый ответ 401; некорректный ввод — 400.

| Запрос                    | Результат                                      |
| ------------------------- | ---------------------------------------------- |
| POST /auth/refreshToken   | 201, новый access JWT и ротация refresh-cookie |
| POST /auth/signOut        | 204, отзыв сессии и очистка cookie             |
| GET /auth/myUserInfo      | 200, текущие id, displayName и sessionId       |
| GET /sessions             | 200, собственные сессии с признаком isCurrent  |
| POST /sessions/others     | 204, отзыв остальных сессий                    |
| POST /sessions/:sessionId | 204, отзыв собственной указанной сессии        |

`signIn`, `refreshToken` и `signOut` требуют `Origin`, точно совпадающий с `WEB_ORIGIN`; отсутствующий или чужой Origin даёт 403. Refresh-cookie называется `refresh_token`: HttpOnly, SameSite=Lax, Path=/, Secure в production, срок 7 дней. Access JWT действует 15 минут; при аутентификации также проверяется активность сессии в БД. Отзыв сессии прекращает доступ с её access JWT.

`myUserInfo` и маршруты сессий требуют Bearer JWT. Для refresh и выхода браузер передаёт cookie. Повторный refresh использованным токеном отклоняется и отзывает его семейство.

Публичные проекции /users, /users/:id и регистрации содержат только id/displayName. Email, passwordHash и внутренние поля БД в эти ответы не включаются.

E2E включают тот же StandardSchemaValidationPipe с transform: true, что подключён в main.ts. Проверяются нормализация, границы длины пароля и сохранение пробелов, верификация сохранённого хеша, отказ в неверном вводе, отсутствие credentials в ответах и конкурентная регистрация email. Unit-тесты сервиса проверяют точное преобразование ошибок хранилища.

### Приключения

Все маршруты требуют Bearer JWT. Владелец определяется по текущему пользователю.

| Запрос                          | Результат                                                   |
| ------------------------------- | ----------------------------------------------------------- |
| POST /adventures                | 201 и созданное приключение                                 |
| GET /adventures                 | 200, собственные приключения по updatedAt от новых к старым |
| GET /adventures/:adventureId    | 200 и собственное приключение                               |
| PATCH /adventures/:adventureId  | 200 и обновлённое приключение                               |
| DELETE /adventures/:adventureId | 204 без тела                                                |

Тело создания: `{ "title": "Потерянная кузница", "description": "Найти кузницу в горах" }`. Оба поля обязательны, обрезаются по краям и должны оставаться непустыми строками. PATCH принимает одно или оба этих поля и требует хотя бы одно изменение. Неизвестные поля исключаются Zod-схемой: клиент не назначает `ownerId`, `id` или даты.

Ответ содержит `id`, `ownerId`, `title`, `description`, `createdAt`, `updatedAt`; даты передаются строками ISO. Чужое и отсутствующее приключение при чтении, изменении или удалении дают 404. Некорректные данные и UUID дают 400, отсутствие аутентификации — 401. После удаления владельца запись остаётся с `ownerId: null` и не входит в списки собственных приключений.

### Черновик и публикация приключения

Для этих маршрутов нужны Bearer JWT и право владельца.

| Запрос                                  | Тело                                     | Результат                                                                       |
| --------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------- |
| `GET /adventures/:adventureId/draft`    | —                                        | `200` и текущий черновик с `draftRevision`, `scenes` и `transitions`            |
| `PUT /adventures/:adventureId/draft`    | `{ draftRevision, scenes, transitions }` | `200` и сохранённый черновик                                                    |
| `POST /adventures/:adventureId/publish` | `{ draftRevision }`                      | `201` и метаданные новой версии либо `200` и существующая версия той же ревизии |

В черновике каждая сцена содержит `id`, `sceneType` (`START`, `SCENE` или `END`), `name`, `description`, `coordinateX` и `coordinateY`. Переход содержит `id`, `sourceSceneId`, `targetSceneId` и `description`. Изменение графа, названия или описания увеличивает `draftRevision`. Повторное сохранение того же графа с актуальной ревизией оставляет её прежней.

Публикация требует линейный путь от одного `START` до одного `END` без циклов и недостижимых сцен. Ответ содержит `id` опубликованной версии, `adventureId`, `version`, `draftRevision` и `publishedAt`. Используй `id` как `adventureVersionId`, чтобы начать прохождение.

Некорректный граф или тело запроса дают `400`. Чужое или отсутствующее приключение даёт `404`. Устаревшая ревизия и попытка удалить опубликованное приключение дают `409`.

### Прохождения

Все маршруты требуют заголовок `Authorization: Bearer <accessToken>`. Игрок начинает прохождение конкретной опубликованной версии. Последующие публикации сохраняют начатое прохождение на исходной версии.

| Запрос                                      | Тело                         | Результат                                                     |
| ------------------------------------------- | ---------------------------- | ------------------------------------------------------------- |
| `POST /playthroughs`                        | `{ adventureVersionId }`     | `201` и состояние на сцене `START` с ревизией `0`             |
| `GET /playthroughs`                         | —                            | `200` и список своих прохождений с названием и номером версии |
| `GET /playthroughs/:playthroughId`          | —                            | `200` и текущее состояние своего прохождения                  |
| `POST /playthroughs/:playthroughId/advance` | `{ transitionId, revision }` | `200` и состояние после перехода с увеличенной ревизией       |

Список содержит `adventureVersion.title` и `adventureVersion.version`. Записи отсортированы по `updatedAt` от новых к старым, при равном времени — по `id` по убыванию.

Подробное состояние содержит `id`, `adventureVersionId`, `currentScene`, `availableTransitions`, `revision`, `status`, `startedAt`, `updatedAt` и `completedAt`. Клиент отправляет `id` перехода из `availableTransitions` и текущую `revision`. Сервер определяет целевую сцену. При входе в `END` статус становится `COMPLETED`, записывается `completedAt`, список переходов пустеет. До завершения статус `IN_PROGRESS`, а `completedAt` равен `null`.

- `400` при некорректном UUID, теле запроса или недоступном переходе.
- `401` при отсутствии действующей аутентификации.
- `404` для отсутствующей опубликованной версии, отсутствующего или чужого прохождения.
- `409` при устаревшей ревизии, конфликте параллельных запросов или попытке продолжить завершённое прохождение.

### Frontend

Во втором терминале:

```powershell
pnpm run dev:web
```

Открой [http://127.0.0.1:5173/](http://127.0.0.1:5173/). Для авторизации backend должен работать, а WEB_ORIGIN должен совпадать с адресом браузера.

- /signUp — регистрация; после успеха открывается форма входа.
- /signIn — вход; после успеха открывается /myProfile.
- /myProfile — имя текущего пользователя и выход; гостю открывается /signIn.
- /adventures — список собственных приключений.
- /adventures/create — форма создания; после успеха открывается список.
- /adventures/:adventureId/edit — загрузка и редактирование конкретного приключения.

При старте отображается проверка сессии: запрос refreshToken, затем myUserInfo. Отсутствие сессии даёт гостевой экран, недоступность API — сообщение об ошибке. Access token хранится только в памяти, refresh-cookie передаётся браузером автоматически при запросах через /api. После защищённого 401 HTTP-клиент обновляет токен и повторяет запрос один раз; параллельные обновления разделяют один запрос. При входе и успешном выходе QueryClient очищается от данных предыдущего пользователя.

Формы валидируются через React Hook Form и Zod, показывают ошибки ввода и сервера, блокируют повторную отправку до завершения запроса. QueryClientProvider и BrowserRouter доступны и обычному приложению, и React Buddy preview. Список и отдельное приключение загружаются через useQuery. Общая AdventureForm создаёт и редактирует записи через useMutation; PATCH содержит только изменённые поля, сохранение без изменений не отправляет запрос. После сохранения обновляется кеш текущего пользователя и открывается список. Удаление выполняется после подтверждения, блокирует повторную отправку и обновляет список. Ошибки сохранения и удаления оставляют данные на экране для повторной попытки. Маршруты списка, создания и редактирования вложены в одно дерево.

Для отдельной проверки proxy: [http://127.0.0.1:5173/api/health](http://127.0.0.1:5173/api/health). Подробнее: [frontend README](apps/web/README.md).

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

Для PostgreSQL обязательны POSTGRES_USER, POSTGRES_PASSWORD и POSTGRES_DB из корневого .env. Для запуска API также обязательны DATABASE_URL, JWT_SECRET и WEB_ORIGIN; обязательных переменных для web пока нет.

Текущий `.env.example` содержит реквизиты БД. Дополнительно задай в локальном `.env` `JWT_SECRET` (случайный секрет для подписи JWT) и `WEB_ORIGIN=http://127.0.0.1:5173`. Открывай frontend именно по этому адресу: Origin должен совпадать, включая хост и порт. E2e задают отдельные тестовые значения, если переменные не переданы окружением.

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
| `pnpm run lint:core`    | Lint общего пакета Adventure Core                |
| `pnpm run lint:api`     | Lint backend                                     |
| `pnpm run lint:web`     | Lint frontend                                    |
| `pnpm run test:core`    | Unit-тесты общего пакета Adventure Core          |
| `pnpm run test:web`     | Frontend-тесты Vitest и React Testing Library    |
| `pnpm run test:api`     | Unit-тесты backend                               |
| `pnpm run test:api:e2e` | E2e-тесты backend через тестовое HTTP-приложение |

Для текущих e2e-тестов не требуется заранее запускать backend на порту `3000`: тесты создают и закрывают собственное приложение.

Frontend-тесты запускаются через `pnpm run test:web`, watch-режим — `pnpm --filter ./apps/web run test:watch`. Они используют jsdom и подмену HTTP через fetch; backend и PostgreSQL для них не нужны. Проверяются формы, маршрутизация, восстановление сессии, ошибки HTTP, ротация токенов, гонки refresh и очистка кеша при смене пользователя. CI запускает frontend-тесты вместе с проверками backend: `.github/workflows/ci.yml`.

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
├── packages/
│   └── adventure-core/      # Схема черновика и сравнение графов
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

## Следующая задача

Редактор и прохождение в браузере. Автор сохраняет и публикует линейный сценарий, а другой игрок запускает опубликованную версию и продолжает её после перезагрузки. [Этап 8 дорожной карты](docs/product-roadmap.md#8-редактор-и-прохождение-в-браузере).
