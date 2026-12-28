import { NavLink, Outlet, Link, useMatch } from 'react-router';
import { BookOpen, LogOut, UserRound } from 'lucide-react';
import { appRouteTree } from '@web/common/router/router.config.tsx';
import { Brand } from '@web/common/ui/Brand.tsx';
import { Button } from '@web/common/ui/Button.tsx';

export function AppLayout({ onSignOut }: { onSignOut: VoidFunction }) {
  const { myProfile, adventures } = appRouteTree.authenticated.children;
  const inEditor = useMatch(`${adventures.path}/${adventures.children.editor.path}`) !== null;
  return (
    <div className={inEditor ? 'editor-layout' : undefined}>
      <header className="topbar">
        <div className="wrap">
          <Link to={myProfile.path}>
            <Brand />
          </Link>
          <nav aria-label="Основная навигация">
            <NavLink to={myProfile.path}>
              <UserRound size={18} />
              Профиль
            </NavLink>
            <NavLink to={adventures.path}>
              <BookOpen size={18} />
              Приключения
            </NavLink>
          </nav>
          <Button variant="plain" onClick={onSignOut} aria-label="Выйти">
            <LogOut size={18} />
            <span>Выйти</span>
          </Button>
        </div>
      </header>
      <main className={inEditor ? 'editor-layout__main' : 'wrap content'}>
        <Outlet />
      </main>
    </div>
  );
}
