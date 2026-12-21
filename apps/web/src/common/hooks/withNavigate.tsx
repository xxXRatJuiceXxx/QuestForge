import type { ComponentType } from 'react';
import { useNavigate, type NavigateFunction } from 'react-router';

export interface WithNavigateProps {
  navigate: NavigateFunction;
}

export function withNavigate<P extends object>(Component: ComponentType<P & WithNavigateProps>) {
  return function WithNavigate(props: P) {
    const navigate = useNavigate();

    return <Component {...props} navigate={navigate} />;
  };
}
