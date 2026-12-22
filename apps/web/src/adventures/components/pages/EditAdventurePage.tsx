import { withNavigate, type WithNavigateProps } from '@web/common/hooks/withNavigate.tsx';
import { getAdventureById } from '@web/common/api/adventure/adventure.api.ts';
import { skipToken, useQuery } from '@tanstack/react-query';
import { AdventureForm } from '@web/adventures/components/forms/AdventureForm.tsx';

interface EditAdventurePageProps {
  userId: string;
}

export function EditAdventurePageElement({ userId, params }: EditAdventurePageProps & WithNavigateProps<'adventureId'>) {
  const { adventureId } = params;

  const { isPending, data, isError, error } = useQuery({
    queryKey: ['adventures', userId, adventureId],
    queryFn: adventureId ? () => getAdventureById(adventureId) : skipToken,
  });

  if (!adventureId) return <p>Некорректный ID приключения</p>;
  if (isPending) return <p>Загрузка...</p>;
  if (isError) return <p>{error.message}</p>;

  return <AdventureForm key={data.id} userId={userId} adventure={data} />;
}

export const EditAdventurePage = withNavigate<EditAdventurePageProps, 'adventureId'>(EditAdventurePageElement);
