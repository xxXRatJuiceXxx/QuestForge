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
      <label htmlFor="email">Email</label>
      <input id={'email'} type={'email'} autoComplete={'email'} aria-invalid={!!errors.email} {...register('email')} />
      {errors.email && <p role={'alert'}>{errors.email.message}</p>}

      <label htmlFor="password">Password</label>
      <input id={'password'} type={'password'} autoComplete={'current-password'} aria-invalid={!!errors.password} {...register('password')} />
      {errors.password && <p role={'alert'}>{errors.password.message}</p>}

      {errors.root && <p role="alert">{errors.root.message}</p>}
      <button type="submit" disabled={isSubmitting}>
        Отправить
      </button>
    </form>
  );
}
