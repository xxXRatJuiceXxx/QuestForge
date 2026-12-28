import { generatePath, Link } from 'react-router';
import { appRouteTree } from '@web/common/router/router.config.tsx';
import { Button } from '@web/common/ui/Button.tsx';
import { CalendarDays, Pencil, Trash2, Workflow } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { deleteAdventure } from '@web/common/api/adventure/adventure.api.ts';
import type { Adventure } from '@web/common/api/adventure/adventure.types.ts';
import { withNavigate, type WithNavigateProps } from '@web/common/hooks/withNavigate.tsx';

interface AdventureCardProps extends Adventure {
  userId: string;
  cover: string;
}

export function AdventureCardElement({ title, createdAt, description, cover, userId, id, navigate }: AdventureCardProps & WithNavigateProps) {
  const queryClient = useQueryClient();
  const { adventures } = appRouteTree.authenticated.children;
  const editorPath = generatePath(`${adventures.path}/${adventures.children.editor.path}`, { adventureId: id });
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
    <li className="story panel">
      <img alt="" src={cover} loading="lazy" />
      <div className="story-info">
        <time dateTime={createdAt}>
          <CalendarDays size={15} />
          {date.format(new Date(createdAt))}
        </time>
        <h2>{title}</h2>
        <p>{description}</p>
        <Link className="story-editor-link" to={editorPath} aria-label={'Редактор сцен: ' + title}>
          <Workflow size={16} aria-hidden="true" />
          Редактор сцен
        </Link>
      </div>
      {isError && <p role="alert">Не удалось удалить приключение</p>}
      <div className="story-actions">
        <Button variant="plain" onClick={onClickEdit}>
          <Pencil size={16} />
          Редактировать
        </Button>
        <Button variant="danger" busy={isPending} onClick={onClickDelete} aria-label="Удалить" title="Удалить">
          {!isPending && <Trash2 size={18} />}
        </Button>
      </div>
    </li>
  );
}
const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long' });

export const AdventureCard = withNavigate<AdventureCardProps>(AdventureCardElement);
