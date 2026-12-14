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

Текущий health endpoint подтверждает доступность HTTP-приложения. Проверок базы данных и других зависимостей в нём пока нет.

## Технологии

| Область        | Уже подключено                      |
| -------------- | ----------------------------------- |
| Frontend       | React, TypeScript, Vite             |
| Backend        | Node.js, NestJS, TypeScript         |
| Проверки       | Vitest, Supertest, ESLint, Prettier |
| Workspace      | pnpm, общий lockfile                |
| Инструменты UI | React Buddy                         |

Планируемые технологии: PostgreSQL, Prisma, Redis, Socket.IO, BullMQ, OpenAPI, TanStack Query, Redux Toolkit, Tailwind CSS, React Flow, Storybook и Docker. Их подключение выполняется отдельными задачами; этот список не означает, что они уже настроены.

Планируемые продуктовые возможности: авторизация и сессии, профили и друзья, чаты, игровые комнаты, конструктор персонажей, редактор квестов, серверный движок сценариев, инвентарь и уведомления.

## Требования

- Node.js `24.20.0`, согласно корневому `engines.node`. При настройке проекта использовался Node.js `24.20.0`.
- pnpm `12.29.0`, согласно корневому `packageManager`.
- Git.

React Buddy и WebStorm нужны только для соответствующих IDE-возможностей. Обычный запуск приложения выполняется из терминала.

Проверить версии:

```powershell
node --version
pnpm --version
git --version
```

Если pnpm ещё не установлен:

```powershell
npm install --global pnpm@11.25.0
```

Поле `engines` описывает допустимую версию Node.js, но само не устанавливает и не переключает Node.js.

## Установка

После получения репозитория открой терминал в его корне и выполни:

```powershell
pnpm install --frozen-lockfile
```

Все приведённые ниже команды также выполняются из корня репозитория. При намеренном изменении зависимостей используй команды pnpm и коммить обновлённый `pnpm-lock.yaml` вместе с соответствующим `package.json`.

## Локальный запуск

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

Обязательных переменных окружения для текущего запуска нет.

Backend читает `PORT` из окружения процесса, а при его отсутствии использует `3000`. Если порт backend меняется, нужно также изменить `server.proxy['/api'].target` в конфигурации Vite.

Автоматическая загрузка `.env` в backend пока не настроена. Локальные `.env` и `.env.*` исключены из Git; правило для `.env.example` позволяет в дальнейшем хранить пример без секретов.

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

## Следующие задачи Sprint 0

- Поднять PostgreSQL через Docker Compose и подключить Prisma.
- Добавить инструкцию работы с БД и миграциями после реализации.

Критерий завершения Sprint 0: проект разворачивается по инструкции, проходит автоматические проверки в CI и запускается с базой данных. Регистрация пользователей — первая планируемая продуктовая задача следующего этапа.
