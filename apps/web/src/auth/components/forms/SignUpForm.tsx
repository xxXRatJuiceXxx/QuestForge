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
      <label htmlFor="displayName">Name</label>
      <input id={'displayName'} type={'text'} autoComplete={'name'} aria-invalid={!!errors.displayName} {...register('displayName')} />
      {errors.displayName && <p role={'alert'}>{errors.displayName.message}</p>}

      <label htmlFor="email">Email</label>
      <input id={'email'} type={'email'} autoComplete={'email'} aria-invalid={!!errors.email} {...register('email')} />
      {errors.email && <p role={'alert'}>{errors.email.message}</p>}

      <label htmlFor="password">Password</label>
      <input id={'password'} type={'password'} autoComplete={'new-password'} aria-invalid={!!errors.password} {...register('password')} />
      {errors.password && <p role={'alert'}>{errors.password.message}</p>}

      {errors.root && <p role="alert">{errors.root.message}</p>}
      <button type="submit" disabled={isSubmitting}>
        Отправить
      </button>
    </form>
  );
}
