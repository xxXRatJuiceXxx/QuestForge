# QuestForge frontend

React и Vite: регистрация, вход, восстановление сессии, профиль и выход. Для маршрутов используется React Router, для форм — React Hook Form и Zod. TanStack Query используется для списка, загрузки по ID, создания, изменения и удаления приключений.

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
- src/adventures — список, карточки с подтверждением удаления, страница редактирования и общая AdventureForm для создания/изменения.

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

## Вложенные маршруты и navigate

Единственный источник маршрутов — appRouteTree в src/common/router/router.config.tsx. Это дерево объектов с path, index, children и фабриками элементов; отдельного словаря AppPaths нет. Группы guest/authenticated не добавляют сегмент URL. У /adventures дочерний маршрут create имеет относительный path, поэтому полный адрес — /adventures/create. createAppRoutes рекурсивно преобразует дерево в RouteObject[], а AppRoutes передаёт его в useRoutes. Если у родителя появится собственный layout, он должен выводить Outlet для дочернего элемента.

AppPath рекурсивно выводится из typeof appRouteTree: объединяет родительский и дочерний path и исключает wildcard. AppNavigate принимает известный полный путь, объект с таким pathname или числовое перемещение по истории. Неизвестные строки, wildcard и ../ не допускаются контрактом приложения. Это проверка TypeScript; ввод URL пользователем по-прежнему обрабатывается fallback-маршрутом.

withNavigate внедряет navigate и params через useNavigate/useParams. Параметр K задаёт имена доступных params; страница редактирования получает adventureId из URL. Компонент объявляет обычные props отдельно от AppNavigateProps и оборачивается с явным типом обычных props:

```tsx
interface PageProps {
  userId: string;
}
function PageElement({ userId, navigate }: PageProps & AppNavigateProps) {
  // navigate('/unknown') — ошибка TypeScript.
  return <button onClick={() => navigate('/adventures')}>{userId}</button>;
}
export const Page = withNavigate<PageProps>(PageElement);
```

Снаружи передаётся только userId. Для строгой навигации компоненты используют AppNavigateProps; стандартные useNavigate/NavigateFunction библиотеки сохраняют свой общий контракт. router.typecheck.ts компилируется обычной сборкой и содержит положительные и отрицательные проверки путей и внешних props. router.test.tsx проверяет вложенные URL, index, fallback, защиту гостевых переходов и сценарий список → создание → список.

## Редактирование и удаление приключений

Редактирование открывается по /adventures/:adventureId/edit и загружает запись через GET /adventures/:id. AdventureForm принимает необязательное adventure: без него создаёт запись, с ним отправляет частичный PATCH только изменённых title/description. При отсутствии изменений запрос не выполняется; после нормализации тех же значений форма возвращается в чистое состояние. Пустые поля отклоняются до отправки, кнопка сохранения блокируется на время запроса. При смене ID форма получает новый key, чтобы не сохранять поля предыдущего закешированного приключения.

Сохранение инвалидирует список и карточку текущего пользователя, затем возвращает к списку. Карточка запрашивает подтверждение перед DELETE, блокирует повторное удаление и обновляет список после ответа 204. При ошибке форма/карточка остаётся на экране с возможностью повторить запрос.

adventures.crud.test.tsx проверяет настоящую маршрутизацию, внедрение параметров через HOC, частичные обновления, валидацию, отсутствие лишнего PATCH, повторные попытки, блокировку дублирующих запросов, обновление кеша, смену закешированных записей и подтверждение удаления. Ответы сервера подменяются только на границе fetch.
