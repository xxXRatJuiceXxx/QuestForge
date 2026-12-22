import { Button } from '@web/common/ui/Button.tsx';
import { ArrowLeft, Check } from 'lucide-react';
import { Link } from 'react-router';
import { Field } from '@web/common/ui/Field.tsx';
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
    <section className="editor">
      <Link className="back" to={appRouteTree.authenticated.children.adventures.path}>
        <ArrowLeft size={17} />
        Мои приключения
      </Link>
      <div className="editor-panel panel">
        <div>
          <h1>{adventure ? 'Редактирование' : 'Новое приключение'}</h1>
          <form noValidate onSubmit={handleSubmit(handleSaveAdventure)}>
            <Field label="Название приключения" placeholder="Тайна старого маяка" error={errors.title?.message} {...register('title')} />
            <Field
              multiline
              rows={6}
              label="Описание"
              placeholder="Где начинается история и что ждёт героев?"
              error={errors.description?.message}
              {...register('description')}
            />
            {errors.root && <p role="alert">{errors.root.message}</p>}
            <div className="actions">
              <Button type="submit" busy={isSubmitting} disabled={!isDirty}>
                {isSubmitting ? (
                  'Сохранение...'
                ) : (
                  <>
                    <Check size={18} />
                    Сохранить
                  </>
                )}
              </Button>
              <Button variant="plain" disabled={isSubmitting} onClick={() => navigate(appRouteTree.authenticated.children.adventures.path)}>
                Отмена
              </Button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}

export const AdventureForm = withNavigate<AdventureFormProps>(AdventureFormElement);
