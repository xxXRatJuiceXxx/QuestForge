import { AuthLayout } from '@web/auth/components/AuthLayout.tsx';
import { Button } from '@web/common/ui/Button.tsx';
import { type Dispatch, type SetStateAction, useEffect, useState } from 'react';
import '@web/App.css';
import { useQueryClient } from '@tanstack/react-query';
import { getMyUserInfo, restoreSession, signIn, signOut, signUp } from '@web/common/api/auth/auth.api.ts';
import type { AuthenticatedUser, SignInUserDto, SignUpUserDto } from '@web/common/api/auth/auth.types.ts';
import { withNavigate } from '@web/common/hooks/withNavigate.tsx';
import type { AppNavigateProps } from '@web/common/router/router.types.ts';
import { AppRoutes } from '@web/common/router/router.view.tsx';
import { appRouteTree, createAppRoutes } from '@web/common/router/router.config.tsx';

type AuthState = { status: 'loading' } | { status: 'guest' } | { status: 'authenticated'; user: AuthenticatedUser } | { status: 'error' };

function onMount(setAuth: Dispatch<SetStateAction<AuthState>>) {
  let ignore = false;
  restoreSession()
    .then((user) => {
      if (ignore) return;
      setAuth(user ? { status: 'authenticated', user } : { status: 'guest' });
    })
    .catch(() => {
      if (!ignore) setAuth({ status: 'error' });
    });

  return () => {
    ignore = true;
  };
}

function AppElement({ navigate }: AppNavigateProps) {
  const queryClient = useQueryClient();
  const [auth, setAuth] = useState<AuthState>({ status: 'loading' });
  useEffect(() => onMount(setAuth), []);

  const handleSignIn = async (signInUser: SignInUserDto) => {
    await signIn(signInUser);
    const user = await getMyUserInfo();
    queryClient.clear();
    setAuth({ status: 'authenticated', user });
  };

  const handleSignUp = async (signUnUser: SignUpUserDto) => {
    await signUp(signUnUser);
    navigate(appRouteTree.guest.children.signIn.path, { replace: true });
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      queryClient.clear();
      setAuth({ status: 'guest' });
    } catch (error) {
      setAuth({ status: 'error' });
      console.error(error);
    }
  };
  if (auth.status === 'loading') {
    return <AuthLayout title="Проверяем сессию..." />;
  }
  if (auth.status === 'error') {
    return (
      <AuthLayout title="Не удалось проверить сессию" subtitle="Проверь подключение и попробуй ещё раз.">
        <Button onClick={() => window.location.reload()}>Повторить попытку</Button>
      </AuthLayout>
    );
  }
  const routes = createAppRoutes({
    user: auth.status === 'authenticated' ? auth.user : null,
    onSignIn: handleSignIn,
    onSignUp: handleSignUp,
    onSignOut: handleSignOut,
  });

  return <AppRoutes routes={routes} />;
}

export const App = withNavigate<object>(AppElement);
