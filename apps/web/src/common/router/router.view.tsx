import { useRoutes, type RouteObject } from 'react-router';

export function AppRoutes({ routes }: { routes: RouteObject[] }) {
  return useRoutes(routes);
}
