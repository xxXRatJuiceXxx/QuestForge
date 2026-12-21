import { SignInForm } from '@web/auth/components/forms/SignInForm.tsx';
import type { SignInUserDto } from '@web/auth/auth.types.ts';
import { Link } from 'react-router';

interface SignInPageProps {
  onSubmitForm: (data: SignInUserDto) => Promise<void>;
}

export function SignInPage({ onSubmitForm }: SignInPageProps) {
  return (
    <>
      <Link to="/signUp">Регистрация</Link>
      <SignInForm onSubmitForm={onSubmitForm} />
    </>
  );
}
