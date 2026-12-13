export interface AuthUser {
  id: string;
  email: string;
  displayName: string | null;
  createdAt: string;
}

export interface AuthSession {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: number;
}

export interface AuthCredentials {
  email: string;
  password: string;
  displayName?: string;
}
