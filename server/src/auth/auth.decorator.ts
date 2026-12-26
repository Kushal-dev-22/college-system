import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'college-system:is-public';
export const ROLES_KEY = 'college-system:roles';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const Roles = (...roles: Array<'MANAGEMENT' | 'STUDENT'>) => SetMetadata(ROLES_KEY, roles);
