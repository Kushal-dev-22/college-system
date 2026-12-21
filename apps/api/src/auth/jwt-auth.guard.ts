import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, JwtClaims } from './auth.types';
import { IS_PUBLIC_KEY } from './public.decorator';

type AuthenticatedRequest = Request & { user: AuthUser };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException('A bearer token is required');
    }

    let claims: JwtClaims;
    try {
      claims = await this.jwt.verifyAsync<JwtClaims>(authorization.slice(7));
    } catch {
      throw new UnauthorizedException('The bearer token is invalid or expired');
    }
    if (
      typeof claims.sub !== 'string' ||
      typeof claims.email !== 'string' ||
      !Object.values(UserRole).includes(claims.role)
    ) {
      throw new UnauthorizedException('The bearer token has invalid claims');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: claims.sub },
      include: { student: true }
    });
    if (!user?.isActive || user.role !== claims.role) {
      throw new UnauthorizedException('The account is inactive or no longer authorized');
    }

    request.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      studentId: user.student?.id ?? null
    };
    return true;
  }
}
