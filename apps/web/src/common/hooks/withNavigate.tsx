import type { ComponentType } from 'react';
import { useNavigate, useParams, type NavigateFunction } from 'react-router';

export interface WithNavigateProps<K extends string = string> {
  navigate: NavigateFunction;
  params: ReturnType<typeof useParams<K>>;
}

export function withNavigate<P extends object, K extends string = string>(Component: ComponentType<P & WithNavigateProps<K>>) {
  return function WithNavigate(props: P) {
    const navigate = useNavigate();
    const params = useParams<K>();

    return <Component {...props} navigate={navigate} params={params} />;
  };
}
