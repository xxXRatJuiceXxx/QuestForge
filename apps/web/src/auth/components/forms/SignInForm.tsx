import { ArrowRight, LockKeyhole, Mail } from 'lucide-react';
import { Button } from '@web/common/ui/Button.tsx';
import { Field } from '@web/common/ui/Field.tsx';
import { useForm } from 'react-hook-form';
import { type SignInUserDto, userSignInSchema } from '@web/common/api/auth/auth.types.ts';
import { zodResolver } from '@hookform/resolvers/zod';
import { AuthApiError } from '@web/common/api/auth/auth.api.error.ts';

interface SignInFormProps {
  onSubmitForm: (data: SignInUserDto) => Promise<void>;
}

export function SignInForm({ onSubmitForm }: SignInFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignInUserDto>({ defaultValues: { email: '', password: '' }, resolver: zodResolver(userSignInSchema) });
  const submitCredentials = async (data: SignInUserDto) => {
    try {
      await onSubmitForm(data);
    } catch (error) {
      const message = error instanceof AuthApiError && error.status === 401 ? 'Неверный email или пароль' : 'Не удалось выполнить вход';

      setError('root', { message });
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(submitCredentials)}>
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
        autoComplete="current-password"
        placeholder="Введи пароль"
        error={errors.password?.message}
        {...register('password')}
      />
      {errors.root && <p role="alert">{errors.root.message}</p>}
      <Button type="submit" busy={isSubmitting}>
        Войти{!isSubmitting && <ArrowRight size={19} />}
      </Button>
    </form>
  );
}
