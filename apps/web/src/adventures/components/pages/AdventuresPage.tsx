import { Button } from '@web/common/ui/Button.tsx';
import { QueryStatus } from '@web/common/ui/QueryStatus.tsx';
import { BookOpen, Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getAdventures } from '@web/common/api/adventure/adventure.api.ts';

import type { User } from '@web/common/api/auth/auth.types.ts';
import { AdventureCard } from '@web/adventures/components/card/AdventureCard.tsx';
import { withNavigate } from '@web/common/hooks/withNavigate.tsx';
import type { AppNavigateProps } from '@web/common/router/router.types.ts';
import { appRouteTree } from '@web/common/router/router.config.tsx';

interface AdventuresPageProps {
  user: User;
}

function AdventuresPageElement({ user, navigate }: AdventuresPageProps & AppNavigateProps) {
  const { isPending, data, isError, refetch } = useQuery({
    queryKey: ['adventures', user.id],
    queryFn: () => getAdventures(),
  });

  const onClickCreateAdventure = () => {
    const adventures = appRouteTree.authenticated.children.adventures;
    navigate(`${adventures.path}/${adventures.children.create.path}`);
  };

  return (
    <section>
      <div className="page-title">
        <h1>Мои приключения</h1>
        <Button onClick={onClickCreateAdventure}>
          <Plus size={19} />
          Создать новое приключение
        </Button>
      </div>
      {isPending ? (
        <QueryStatus />
      ) : isError ? (
        <QueryStatus error="Не удалось загрузить приключения" retry={() => void refetch()} />
      ) : data.length === 0 ? (
        <div className="empty panel">
          <BookOpen size={42} />
          <h2>Пока нет приключений</h2>
          <p>Создай первое приключение, чтобы оно появилось здесь.</p>
        </div>
      ) : (
        <ul className="library">
          {data.map((adventure) => (
            <AdventureCard key={adventure.id} {...adventure} userId={user.id} cover={covers[Number.parseInt(adventure.id.slice(0, 8), 16) % covers.length]} />
          ))}
        </ul>
      )}
    </section>
  );
}
const covers = ['/art/citadel.webp', '/art/grove.webp', '/art/beacon.webp'];

export const AdventuresPage = withNavigate<AdventuresPageProps>(AdventuresPageElement);
