import { AppLayout } from '@web/common/ui/AppLayout.tsx';
import type { ReactElement } from 'react';
import { Navigate, type RouteObject } from 'react-router';
import { SignInPage } from '@web/auth/components/pages/SignInPage.tsx';
import { SignUpPage } from '@web/auth/components/pages/SignUpPage.tsx';
import { MyProfilePage } from '@web/my_profile/componets/pages/MyProfilePage.tsx';
import { AdventuresPage } from '@web/adventures/components/pages/AdventuresPage.tsx';
import { AdventureForm } from '@web/adventures/components/forms/AdventureForm.tsx';
import type { AppRouteTree, AppRoutesOptions } from '@web/common/router/router.types.ts';
import { EditAdventurePage } from '@web/adventures/components/pages/EditAdventurePage.tsx';
import { AdventureEditorPage } from '@web/adventures/components/pages/AdventureEditorPage.tsx';

export const appRouteTree = {
  guest: {
    access: 'guest',
    children: {
      signIn: {
        path: '/signIn',
        element: ({ onSignIn }: AppRoutesOptions): ReactElement => <SignInPage onSubmitForm={onSignIn} />,
      },
      signUp: {
        path: '/signUp',
        element: ({ onSignUp }: AppRoutesOptions): ReactElement => <SignUpPage onSubmitForm={onSignUp} />,
      },
    },
  },
  authenticated: {
    access: 'authenticated',
    element: ({ onSignOut }: AppRoutesOptions) => <AppLayout onSignOut={onSignOut} />,
    children: {
      myProfile: {
        path: '/myProfile',
        element: ({ user }: AppRoutesOptions): ReactElement | null => user && <MyProfilePage userInfo={user} />,
      },
      adventures: {
        path: '/adventures',
        children: {
          index: {
            index: true,
            element: ({ user }: AppRoutesOptions): ReactElement | null => user && <AdventuresPage user={user} />,
          },
          create: {
            path: 'create',
            element: ({ user }: AppRoutesOptions): ReactElement | null => user && <AdventureForm userId={user.id} />,
          },
          edit: {
            path: `:adventureId/edit`,
            element: ({ user }: AppRoutesOptions): ReactElement | null => user && <EditAdventurePage userId={user.id} />,
          },
          editor: {
            path: ':adventureId/editor',
            element: ({ user }: AppRoutesOptions): ReactElement | null => user && <AdventureEditorPage userId={user.id} />,
          },
        },
      },
    },
  },
  fallback: {
    path: '*',
    element: ({ user }: AppRoutesOptions): ReactElement => (
      <Navigate to={user ? appRouteTree.authenticated.children.myProfile.path : appRouteTree.guest.children.signIn.path} replace />
    ),
  },
} as const satisfies AppRouteTree;

export function createAppRoutes(options: AppRoutesOptions): RouteObject[] {
  function buildRoutes(tree: AppRouteTree): RouteObject[] {
    return Object.values(tree).flatMap((route): RouteObject[] => {
      if (route.access === 'guest' && options.user) return [];
      if (route.access === 'authenticated' && !options.user) return [];
      const element = route.element?.(options);
      if (route.index) return [{ index: true, element }];
      return [{ path: route.path, element, children: route.children ? buildRoutes(route.children) : undefined }];
    });
  }
  return buildRoutes(appRouteTree);
}
