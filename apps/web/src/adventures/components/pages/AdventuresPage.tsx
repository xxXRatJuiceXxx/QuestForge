import { useQuery } from '@tanstack/react-query';
import { getAdventures } from '@web/common/api/adventure/adventure.api.ts';
import type { Adventure } from '@web/common/api/adventure/adventure.types.ts';
import type { User } from '@web/common/api/auth/auth.types.ts';
import { AdventureCard } from '@web/adventures/components/card/AdventureCard.tsx';
import { withNavigate } from '@web/common/hooks/withNavigate.tsx';
import type { AppNavigateProps } from '@web/common/router/router.types.ts';
import { appRouteTree } from '@web/common/router/router.config.tsx';

interface AdventuresPageProps {
  user: User;
}

function AdventuresPageElement({ user, navigate }: AdventuresPageProps & AppNavigateProps) {
  const { isPending, data, isError, error } = useQuery({
    queryKey: ['adventures', user.id],
    queryFn: () => getAdventures(),
  });

  if (isPending) return 'Loading...';
  if (isError) return <span>Error: {error.message}</span>;

  const onClickCreateAdventure = () => {
    const adventures = appRouteTree.authenticated.children.adventures;
    navigate(`${adventures.path}/${adventures.children.create.path}`);
  };

  return (
    <div>
      <button onClick={onClickCreateAdventure}>Создать новое приключение</button>
      <ul>
        {data.map(({ title, createdAt, updatedAt, description, ownerId, id }: Adventure) => (
          <AdventureCard key={id} id={id} title={title} createdAt={createdAt} description={description} ownerId={ownerId} userId={user.id} updatedAt={updatedAt} />
        ))}
      </ul>
    </div>
  );
}

export const AdventuresPage = withNavigate<AdventuresPageProps>(AdventuresPageElement);
