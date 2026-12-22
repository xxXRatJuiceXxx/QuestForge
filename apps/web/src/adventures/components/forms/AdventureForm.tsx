import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type Adventure, type CreateAdventureDto, type UpdateAdventureDto, createAdventureSchema } from '@web/common/api/adventure/adventure.types.ts';
import { createAdventure, updateAdventure } from '@web/common/api/adventure/adventure.api.ts';
import { withNavigate } from '@web/common/hooks/withNavigate.tsx';
import type { AppNavigateProps } from '@web/common/router/router.types.ts';
import { appRouteTree } from '@web/common/router/router.config.tsx';

interface AdventureFormProps {
  adventure?: Adventure;
  userId: string;
}

type SaveAdventurePayload = { action: 'create'; data: CreateAdventureDto } | { action: 'update'; id: string; data: UpdateAdventureDto };

function getAdventureChanges(adventure: Adventure, data: CreateAdventureDto): UpdateAdventureDto {
  const changes: UpdateAdventureDto = {};
  if (data.title !== adventure.title) changes.title = data.title;
  if (data.description !== adventure.description) changes.description = data.description;
  return changes;
}

function AdventureFormElement({ userId, navigate, adventure }: AdventureFormProps & AppNavigateProps) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<CreateAdventureDto>({
    defaultValues: { title: adventure?.title ?? '', description: adventure?.description ?? '' },
    resolver: zodResolver(createAdventureSchema),
  });

  const { mutateAsync } = useMutation({
    mutationFn: (payload: SaveAdventurePayload) => {
      if (payload.action === 'create') return createAdventure(payload.data);
      return updateAdventure(payload.id, payload.data);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['adventures', userId] });
    },
  });

  const handleSaveAdventure = async (data: CreateAdventureDto) => {
    try {
      if (adventure) {
        const changes = getAdventureChanges(adventure, data);
        if (Object.keys(changes).length === 0) {
          reset(data);
          return;
        }
        await mutateAsync({ action: 'update', id: adventure.id, data: changes });
      } else {
        await mutateAsync({ action: 'create', data });
      }
      navigate(appRouteTree.authenticated.children.adventures.path);
    } catch {
      setError('root', { message: 'Не удалось сохранить приключение' });
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(handleSaveAdventure)}>
      <label htmlFor="title">Название приключения</label>
      <input id="title" type="text" placeholder="Введи название приключения" aria-invalid={!!errors.title} {...register('title')} />
      {errors.title && <p role="alert">{errors.title.message}</p>}

      <label htmlFor="description">Описание</label>
      <textarea id="description" placeholder="Опиши приключение" aria-invalid={!!errors.description} {...register('description')} />
      {errors.description && <p role="alert">{errors.description.message}</p>}

      {errors.root && <p role="alert">{errors.root.message}</p>}

      <button type="submit" disabled={isSubmitting || !isDirty}>
        {isSubmitting ? 'Сохранение...' : 'Сохранить'}
      </button>
    </form>
  );
}

export const AdventureForm = withNavigate<AdventureFormProps>(AdventureFormElement);
