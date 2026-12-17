import {
  applyDecorators,
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { SessionsUseCase } from '../../application/use-cases/sessions.use-case';
import { Account } from '../../domain/account';
import { unwrap } from './unwrap';

export const SESSION_COOKIE = 'store_session';

type AuthenticatedRequest = Request & { account: Account };

export const readSessionToken = ({ headers }: Request): string | null => {
  const prefix = `${SESSION_COOKIE}=`;
  const cookie = headers.cookie?.split('; ').find((entry) => entry.startsWith(prefix));
  return cookie?.slice(prefix.length) || null;
};

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly sessions: SessionsUseCase) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.account = await unwrap(this.sessions.authenticate(readSessionToken(request)));
    return true;
  }
}

export const Authenticated = () =>
  applyDecorators(UseGuards(SessionGuard), ApiCookieAuth(SESSION_COOKIE));

export const CurrentAccount = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Account =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().account,
);
