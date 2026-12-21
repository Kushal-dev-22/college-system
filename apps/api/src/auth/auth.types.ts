import { UserRole } from '@prisma/client';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  studentId: string | null;
}

export interface JwtClaims {
  sub: string;
  email: string;
  role: UserRole;
}
