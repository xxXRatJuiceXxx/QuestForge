import { AuthLayout } from '@web/auth/components/AuthLayout.tsx';
import { appRouteTree } from '@web/common/router/router.config.tsx';
import { SignInForm } from '@web/auth/components/forms/SignInForm.tsx';
import type { SignInUserDto } from '@web/common/api/auth/auth.types.ts';
import { Link } from 'react-router';

interface SignInPageProps {
  onSubmitForm: (data: SignInUserDto) => Promise<void>;
}

export function SignInPage({ onSubmitForm }: SignInPageProps) {
  return (
    <AuthLayout title="С возвращением" subtitle="Войди, чтобы продолжить свои приключения">
      <SignInForm onSubmitForm={onSubmitForm} />
      <p className="switch">
        Нет аккаунта? <Link to={appRouteTree.guest.children.signUp.path}>Зарегистрироваться</Link>
      </p>
    </AuthLayout>
  );
}
