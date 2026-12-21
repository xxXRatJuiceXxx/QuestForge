import { type Dispatch, type SetStateAction, useEffect, useState } from 'react';
import '@web/App.css';
import { useQueryClient } from '@tanstack/react-query';
import { getMyUserInfo, restoreSession, signIn, signOut, signUp } from '@web/common/api/auth/auth.api.ts';
import type { AuthenticatedUser, SignInUserDto, SignUpUserDto } from '@web/auth/auth.types.ts';
import { Route, Routes } from 'react-router';
import { withNavigate, type WithNavigateProps } from '@web/common/hooks/withNavigate.tsx';
import { createAppRoutes } from '@web/common/router/router.config.tsx';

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

function AppElement({ navigate }: WithNavigateProps) {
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
    navigate('/signIn', { replace: true });
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      queryClient.clear();
      setAuth({ status: 'guest' });
    } catch (error) {
      setAuth({ status: 'error' });
      console.log(error);
    }
  };
  if (auth.status === 'loading') {
    return <p>Проверяем сессию...</p>;
  }
  if (auth.status === 'error') {
    return <p>Не удалось проверить сессию</p>;
  }
  const routes = createAppRoutes({
    user: auth.status === 'authenticated' ? auth.user : null,
    onSignIn: handleSignIn,
    onSignUp: handleSignUp,
    onSignOut: handleSignOut,
  });

  return (
    <Routes>
      {routes.map(({ path, element }) => (
        <Route key={path} path={path} element={element} />
      ))}
    </Routes>
  );
}

export const App = withNavigate(AppElement);
