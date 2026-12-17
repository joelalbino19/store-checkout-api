import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CookieOptions, Request, Response } from 'express';
import { SessionsUseCase } from '../../../application/use-cases/sessions.use-case';
import { Environment } from '../../config/environment';
import { LoginRequest, SessionResponse } from '../dto/session.dto';
import { readSessionToken, SESSION_COOKIE } from '../session';
import { unwrap } from '../unwrap';

const LOGIN_LIMIT = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('session')
@Controller('session')
export class SessionController {
  private readonly cookie: CookieOptions;

  constructor(
    private readonly sessions: SessionsUseCase,
    { COOKIE_SECURE }: Environment,
  ) {
    this.cookie = { httpOnly: true, sameSite: 'strict', secure: COOKIE_SECURE, path: '/' };
  }

  @Get()
  get(@Req() request: Request): Promise<SessionResponse> {
    return this.sessions
      .authenticate(readSessionToken(request))
      .match(SessionResponse.from, () => SessionResponse.from(null));
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @Throttle(LOGIN_LIMIT)
  async open(
    @Body() { email, password }: LoginRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionResponse> {
    const { token, account, expiresAt } = await unwrap(this.sessions.open(email, password));
    response.cookie(SESSION_COOKIE, token, { ...this.cookie, expires: expiresAt });
    return SessionResponse.from(account);
  }

  @Delete()
  async close(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionResponse> {
    await unwrap(this.sessions.close(readSessionToken(request)));
    response.clearCookie(SESSION_COOKIE, this.cookie);
    return SessionResponse.from(null);
  }
}
