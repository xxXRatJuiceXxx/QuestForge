import type { User } from '@web/common/api/auth/auth.types.ts';

interface MyProfilePageProps {
  signOut: VoidFunction;
  userInfo: User;
}

export function MyProfilePage({ userInfo, signOut }: MyProfilePageProps) {
  return (
    <>
      <button onClick={signOut}>Выйти</button>
      <p>{userInfo.displayName}</p>
    </>
  );
}
