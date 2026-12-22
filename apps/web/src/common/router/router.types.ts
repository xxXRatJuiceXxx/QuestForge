import type { ReactElement } from 'react';
import type { NavigateOptions } from 'react-router';
import type { AuthenticatedUser, SignInUserDto, SignUpUserDto } from '@web/common/api/auth/auth.types.ts';
import type { appRouteTree } from '@web/common/router/router.config.tsx';

export interface AppRoutesOptions {
  user: AuthenticatedUser | null;
  onSignIn: (data: SignInUserDto) => Promise<void>;
  onSignUp: (data: SignUpUserDto) => Promise<void>;
  onSignOut: () => Promise<void>;
}

type RouteContent = {
  access?: 'guest' | 'authenticated';
  element?: (options: AppRoutesOptions) => ReactElement | null;
};

export type AppRoute = RouteContent & ({ index: true; path?: never; children?: never } | { index?: false; path?: string; children?: AppRouteTree });

export type AppRouteTree = Readonly<Record<string, AppRoute>>;

type JoinPath<Parent extends string, Path extends string> = Path extends `/${string}` ? Path : Parent extends '' | '/' ? `/${Path}` : `${Parent}/${Path}`;
type NodePath<Node, Parent extends string> = Node extends { path: infer Path extends string } ? JoinPath<Parent, Path> : Parent;
type NodePaths<Node, Parent extends string> =
  | (Node extends { path: infer Path extends string }
      ? Path extends `${string}*${string}`
        ? never
        : NodePath<Node, Parent>
      : Node extends { index: true }
        ? Parent extends ''
          ? '/'
          : Parent
        : never)
  | (Node extends { children: infer Children extends AppRouteTree } ? RoutePaths<Children, NodePath<Node, Parent>> : never);

export type RoutePaths<Tree extends AppRouteTree, Parent extends string = ''> = {
  [Key in keyof Tree]: NodePaths<Tree[Key], Parent>;
}[keyof Tree];

export type AppPath = RoutePaths<typeof appRouteTree>;

export interface AppNavigate {
  (to: AppPath | { pathname: AppPath; search?: string; hash?: string }, options?: NavigateOptions): void;
  (delta: number): void;
}

// The generic withNavigate adapter stays unchanged; application components use this narrower contract.
export interface AppNavigateProps {
  navigate: AppNavigate;
}
