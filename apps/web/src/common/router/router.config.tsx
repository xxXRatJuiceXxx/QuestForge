import { Navigate } from 'react-router';
import { SignInPage } from '@web/auth/components/pages/SignInPage.tsx';
import { SignUpPage } from '@web/auth/components/pages/SignUpPage.tsx';
import { MyProfilePage } from '@web/my_profile/componets/pages/MyProfilePage.tsx';
import type { AppRoute } from '@web/common/router/router.types.ts';
import type { AuthenticatedUser, SignInUserDto, SignUpUserDto } from '@web/auth/auth.types.ts';

interface AppRoutesOptions {
  user: AuthenticatedUser | null;
  onSignIn: (data: SignInUserDto) => Promise<void>;
  onSignUp: (data: SignUpUserDto) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function createAppRoutes({ user, onSignIn, onSignUp, onSignOut }: AppRoutesOptions): AppRoute[] {
  if (user) {
    return [
      {
        path: '/myProfile',
        element: <MyProfilePage userInfo={user} signOut={onSignOut} />,
      },
      {
        path: '*',
        element: <Navigate to="/myProfile" replace />,
      },
    ];
  }

  return [
    {
      path: '/signIn',
      element: <SignInPage onSubmitForm={onSignIn} />,
    },
    {
      path: '/signUp',
      element: <SignUpPage onSubmitForm={onSignUp} />,
    },
    {
      path: '*',
      element: <Navigate to="/signIn" replace />,
    },
  ];
}
