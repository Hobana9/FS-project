export type UserRole = 'inspector' | 'dispatcher';

export type UserProfile = {
  id: number;
  username: string;
  display_name: string;
  role: UserRole;
};

export type LoginInput = {
  username: string;
  password: string;
};

export type RegisterInput = LoginInput & {
  display_name: string;
};

export type AuthSession = {
  accessToken: string;
  user: UserProfile;
};

export const roleLabels: Record<UserRole, string> = {
  inspector: 'Инспектор',
  dispatcher: 'Диспетчер',
};