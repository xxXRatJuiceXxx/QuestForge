import { ArrowRight, BookOpen, Feather, Plus } from 'lucide-react';
import { Link } from 'react-router';
import type { User } from '@web/common/api/auth/auth.types.ts';
import { appRouteTree } from '@web/common/router/router.config.tsx';

export function MyProfilePage({ userInfo }: { userInfo: User }) {
  const { adventures } = appRouteTree.authenticated.children;
  return (
    <section className="profile">
      <div className="profile-banner">
        <div className="eyebrow">
          <Feather size={17} /> Профиль автора
        </div>
        <h1>{userInfo.displayName}</h1>
      </div>
      <div className="destinations">
        <Link to={adventures.path}>
          <BookOpen />
          <div>
            <h2>Мои приключения</h2>
            <p>Открыть коллекцию историй</p>
          </div>
          <ArrowRight />
        </Link>
        <Link to={adventures.path + '/' + adventures.children.create.path}>
          <Plus />
          <div>
            <h2>Новое приключение</h2>
            <p>Начать историю с чистого листа</p>
          </div>
          <ArrowRight />
        </Link>
      </div>
    </section>
  );
}
