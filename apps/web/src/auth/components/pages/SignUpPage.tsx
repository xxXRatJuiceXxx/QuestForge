import { AuthLayout } from '@web/auth/components/AuthLayout.tsx';
import { appRouteTree } from '@web/common/router/router.config.tsx';
import type { SignUpUserDto } from '@web/common/api/auth/auth.types.ts';
import { Link } from 'react-router';
import { SignUpForm } from '@web/auth/components/forms/SignUpForm.tsx';

interface SignUpPageProps {
  onSubmitForm: (data: SignUpUserDto) => Promise<void>;
}

export function SignUpPage({ onSubmitForm }: SignUpPageProps) {
  return (
    <AuthLayout title="Создать аккаунт" subtitle="Зарегистрируйся, чтобы создавать свои миры">
      <SignUpForm onSubmitForm={onSubmitForm} />
      <p className="switch">
        Уже есть аккаунт? <Link to={appRouteTree.guest.children.signIn.path}>Войти</Link>
      </p>
    </AuthLayout>
  );
}
