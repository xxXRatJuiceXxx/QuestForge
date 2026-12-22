import { appRouteTree } from '@web/common/router/router.config.tsx';
import type { SignUpUserDto } from '@web/common/api/auth/auth.types.ts';
import { Link } from 'react-router';
import { SignUpForm } from '@web/auth/components/forms/SignUpForm.tsx';

interface SignUpPageProps {
  onSubmitForm: (data: SignUpUserDto) => Promise<void>;
}

export function SignUpPage({ onSubmitForm }: SignUpPageProps) {
  return (
    <>
      <Link to={appRouteTree.guest.children.signIn.path}>Авторизация</Link> <SignUpForm onSubmitForm={onSubmitForm} />
    </>
  );
}
