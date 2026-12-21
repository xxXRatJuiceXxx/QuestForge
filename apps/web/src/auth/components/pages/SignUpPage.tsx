import type { SignUpUserDto } from '@web/auth/auth.types.ts';
import { Link } from 'react-router';
import { SignUpForm } from '@web/auth/components/forms/SignUpForm.tsx';

interface SignUpPageProps {
  onSubmitForm: (data: SignUpUserDto) => Promise<void>;
}

export function SignUpPage({ onSubmitForm }: SignUpPageProps) {
  return (
    <>
      <Link to="/signIn">Авторизация</Link> <SignUpForm onSubmitForm={onSubmitForm} />
    </>
  );
}
