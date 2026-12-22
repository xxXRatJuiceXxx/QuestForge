import { useMutation } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { deleteAdventure } from '@web/common/api/adventure/adventure.api.ts';
import type { Adventure } from '@web/common/api/adventure/adventure.types.ts';
import { withNavigate, type WithNavigateProps } from '@web/common/hooks/withNavigate.tsx';

interface AdventureCardProps extends Adventure {
  userId: string;
}

export function AdventureCardElement({ title, createdAt, description, ownerId, userId, id, navigate }: AdventureCardProps & WithNavigateProps) {
  const queryClient = useQueryClient();
  const { mutate, isPending, isError } = useMutation({
    mutationFn: deleteAdventure,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['adventures', userId],
      });
    },
  });

  const onClickDelete = () => {
    if (window.confirm(`Удалить приключение «${title}»?`)) mutate(id);
  };

  const onClickEdit = () => {
    navigate(`/adventures/${id}/edit`);
  };

  return (
    <li>
      <button onClick={onClickEdit}>Редактировать</button>
      <button disabled={isPending} onClick={onClickDelete}>
        Удалить
      </button>
      <p>{title}</p>
      <p>{description}</p>
      <p>{createdAt}</p>
      <p>{ownerId}</p>
      {isError && <div>{'Не удалось удалить приключение'}</div>}
    </li>
  );
}

export const AdventureCard = withNavigate<AdventureCardProps>(AdventureCardElement);
