# QuestForge frontend

React и Vite: регистрация, вход, восстановление сессии, профиль и выход. Для маршрутов используется React Router, для форм — React Hook Form и Zod. QueryClientProvider уже подключён; экран приключений и его queries/mutations остаются следующей задачей.

## Запуск

Из корня workspace:

```powershell
pnpm run dev:api
pnpm run dev:web
```

Команды запускаются в разных терминалах. Frontend: http://127.0.0.1:5173. В корневом .env backend задай WEB_ORIGIN=http://127.0.0.1:5173. Запросы /api проходят через Vite proxy. Настройка БД и JWT описана в [корневом README](../../README.md).

## Код

- src/auth — схемы данных, access token в памяти, формы и страницы авторизации.
- src/common/api/auth — HTTP-запросы, обработка статусов, общий refresh и однократное повторение защищённого запроса.
- src/common/router — маршруты гостя и пользователя.
- src/App.tsx — восстановление авторизации и переходы между состояниями приложения.
- src/main.tsx — стабильный QueryClient, BrowserRouter и React Buddy.
- src/adventures — пока пустые заготовки следующей задачи.

При входе и успешном выходе кеш QueryClient очищается. Access token не записывается в localStorage/sessionStorage; refresh-cookie недоступна JavaScript. Вызовы refresh делят одну выполняющуюся операцию, а запоздалый 401 использует уже обновлённый access token.

## Проверки

Из корня workspace:

```powershell
pnpm run test:web
pnpm run lint:web
pnpm run build:web
pnpm --filter ./apps/web run test:watch
```

Vitest использует jsdom и React Testing Library. Тесты *.test.ts и *.test.tsx лежат рядом с кодом; src/test/setup.ts очищает DOM и подмены после каждого сценария. HTTP подменяется на границе fetch, поэтому PostgreSQL и запущенный API не требуются. Интеграционные тесты используют настоящие формы, маршруты, QueryClient и StrictMode.

Покрыты валидация и нормализация, ошибки credentials и занятый email, повторная отправка форм, вход и выход, восстановление сессии, защита маршрутов, обработка 204/401/ошибок сети, общий refresh при конкурирующих запросах и очистка кеша пользователя. Проверки HTTP с подменой fetch не заменяют браузерную проверку реальных cookie и Origin при интеграции с API.
