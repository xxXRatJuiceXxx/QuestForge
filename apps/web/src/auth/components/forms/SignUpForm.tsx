import { ArrowRight, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { Button } from '@web/common/ui/Button.tsx';
import { Field } from '@web/common/ui/Field.tsx';
import { useForm } from 'react-hook-form';
import { type SignUpUserDto, userSignUpSchema } from '@web/common/api/auth/auth.types.ts';
import { zodResolver } from '@hookform/resolvers/zod';
import { AuthApiError } from '@web/common/api/auth/auth.api.error.ts';

interface SignUpFormProps {
  onSubmitForm: (data: SignUpUserDto) => Promise<void>;
}

export function SignUpForm({ onSubmitForm }: SignUpFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpUserDto>({ defaultValues: { email: '', password: '', displayName: '' }, resolver: zodResolver(userSignUpSchema) });
  const submitCredentials = async (data: SignUpUserDto) => {
    try {
      await onSubmitForm(data);
    } catch (error) {
      const message = error instanceof AuthApiError && error.status === 409 ? 'Пользователь с таким email уже зарегистрирован' : 'Не удалось зарегистрироваться';
      setError('root', { message });
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(submitCredentials)}>
      <Field label="Имя" icon={<UserRound />} autoComplete="nickname" placeholder="Как тебя зовут?" error={errors.displayName?.message} {...register('displayName')} />
      <Field
        label="Электронная почта"
        icon={<Mail />}
        type="email"
        autoComplete="email"
        placeholder="name@example.com"
        error={errors.email?.message}
        {...register('email')}
      />
      <Field
        label="Пароль"
        icon={<LockKeyhole />}
        type="password"
        autoComplete="new-password"
        placeholder="15–128 символов"
        error={errors.password?.message}
        {...register('password')}
      />
      {errors.root && <p role="alert">{errors.root.message}</p>}
      <Button type="submit" busy={isSubmitting}>
        Создать аккаунт{!isSubmitting && <ArrowRight size={19} />}
      </Button>
    </form>
  );
}
