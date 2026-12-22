import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { type CreateAdventureDto, createAdventureSchema } from '@web/common/api/adventure/adventure.types.ts';
import { createAdventure } from '@web/common/api/adventure/adventure.api.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { withNavigate } from '@web/common/hooks/withNavigate.tsx';
import type { AppNavigateProps } from '@web/common/router/router.types.ts';
import { appRouteTree } from '@web/common/router/router.config.tsx';

interface CreateAdventureFormProps {
  userId: string;
}

function CreateAdventureFormElement({ userId, navigate }: CreateAdventureFormProps & AppNavigateProps) {
  const queryClient = useQueryClient();
  const { mutateAsync } = useMutation({
    mutationFn: createAdventure,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['adventures', userId],
      });
    },
  });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { title: '', description: '' }, resolver: zodResolver(createAdventureSchema) });
  const handleCreateAdventure = async (adventure: CreateAdventureDto) => {
    try {
      await mutateAsync(adventure);
      navigate(appRouteTree.authenticated.children.adventures.path);
    } catch {
      setError('root', { message: 'Не удалось создать приключение' });
    }
  };
  return (
    <form noValidate onSubmit={handleSubmit(handleCreateAdventure)}>
      <label htmlFor="title">Название приключения</label>
      <input placeholder={'Введи название приключения'} id={'title'} type={'text'} aria-invalid={!!errors.title} {...register('title')} />
      {errors.title && <p role={'alert'}>{errors.title.message}</p>}

      <label htmlFor="description">Описание</label>
      <textarea placeholder={'Опиши приключение'} id={'description'} aria-invalid={!!errors.description} {...register('description')} />
      {errors.description && <p role={'alert'}>{errors.description.message}</p>}

      {errors.root && <p role="alert">{errors.root.message}</p>}

      <button type="submit" disabled={isSubmitting}>
        Сохранить
      </button>
    </form>
  );
}

export const CreateAdventureForm = withNavigate<CreateAdventureFormProps>(CreateAdventureFormElement);
