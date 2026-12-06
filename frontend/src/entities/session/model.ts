import type { ApiClient } from '../../shared/api/index.ts';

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
  api: ApiClient;
  user: UserProfile;
};

export const roleLabels: Record<UserRole, string> = {
  inspector: 'Инспектор',
  dispatcher: 'Диспетчер',
};