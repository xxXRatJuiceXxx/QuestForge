import type { ComponentProps } from 'react';
import { expectTypeOf } from 'vitest';
import type { AppNavigate, AppPath, AppRouteTree, RoutePaths } from '@web/common/router/router.types.ts';
import type { User } from '@web/common/api/auth/auth.types.ts';
import type { AdventuresPage } from '@web/adventures/components/pages/AdventuresPage.tsx';
import type { Adventure } from '@web/common/api/adventure/adventure.types.ts';
import type { EditAdventurePage } from '@web/adventures/components/pages/EditAdventurePage.tsx';
import type { AdventureForm } from '@web/adventures/components/forms/AdventureForm.tsx';

// Compiled by tsc during build; not executed as a browser test.
export function checkNavigationTypes(navigate: AppNavigate) {
  expectTypeOf<AppPath>().toEqualTypeOf<
    '/signIn' | '/signUp' | '/myProfile' | '/adventures' | '/adventures/create' | '/adventures/:adventureId/edit' | '/adventures/:adventureId/editor'
  >();
  expectTypeOf<ComponentProps<typeof AdventuresPage>>().toEqualTypeOf<{ user: User }>();
  expectTypeOf<ComponentProps<typeof AdventureForm>>().toEqualTypeOf<{ userId: string; adventure?: Adventure }>();
  expectTypeOf<ComponentProps<typeof EditAdventurePage>>().toEqualTypeOf<{ userId: string }>();
  navigate('/adventures');
  navigate('/adventures/create', { replace: true });
  navigate({ pathname: '/signIn', search: '?next=profile', hash: '#form' });
  navigate(-1);
  // @ts-expect-error An unknown pathname is not part of the tree.
  navigate('/unknown');
  // @ts-expect-error Child paths must include their parent prefix.
  navigate('/create');
  // @ts-expect-error Relative paths bypass the route tree.
  navigate('../');
  // @ts-expect-error The wildcard is a matcher, not a navigation target.
  navigate('*');
  // @ts-expect-error Object destinations must also use a known pathname.
  navigate({ pathname: '/unknown' });
  // @ts-expect-error A partial destination without pathname cannot be checked against the tree.
  navigate({ search: '?unknown=true' });
}

const nestedTree = {
  layout: {
    children: {
      quests: {
        path: '/quests',
        children: {
          index: { index: true },
          chapters: { path: 'chapters', children: { scene: { path: 'scene' } } },
        },
      },
    },
  },
} as const satisfies AppRouteTree;

export function checkNestedPaths(navigate: (path: RoutePaths<typeof nestedTree>) => void) {
  expectTypeOf<RoutePaths<typeof nestedTree>>().toEqualTypeOf<'/quests' | '/quests/chapters' | '/quests/chapters/scene'>();
  navigate('/quests/chapters/scene');
  // @ts-expect-error The leaf segment alone is not a full pathname.
  navigate('/scene');
  // @ts-expect-error Unknown descendants must not be accepted.
  navigate('/quests/anything');
}
