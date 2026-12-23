import { Body, Controller, ForbiddenException, Get, HttpCode, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { type SignInUserDto, userSignInSchema, type SignUpUserDto, userSignUpSchema } from '@api/users/schemas/userSchema.js';
import { AuthorizationService } from '@api/authorization/authorization.service.js';
import { CurrentUser, Public } from '@nestjs/authentication';
import type { Response, Request, CookieOptions } from 'express';
import type { User } from '@api/users/user.type.js';
import { ConfigService } from '@nestjs/config';

const REFRESH_COOKIE_NAME = 'refresh_token';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

@Controller('auth')
export class AuthorizationController {
  constructor(
    private readonly authorizationService: AuthorizationService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('signUp')
  async signUp(@Body({ schema: userSignUpSchema }) user: SignUpUserDto) {
    return await this.authorizationService.signUp(user);
  }

  @Public()
  @Post('signIn')
  async signIn(@Req() request: Request, @Res({ passthrough: true }) response: Response, @Body({ schema: userSignInSchema }) user: SignInUserDto) {
    this.assertTrustedOrigin(request);
    const tokens = await this.authorizationService.signIn(user);
    this.setRefreshCookie(response, tokens.refreshToken);
    return {
      accessToken: tokens.accessToken,
      expiresIn: tokens.expiresIn,
    };
  }

  @Public()
  @Post('signOut')
  @HttpCode(204)
  async signOut(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    this.assertTrustedOrigin(request);
    const refreshToken = this.getRefreshToken(request);
    if (refreshToken) await this.authorizationService.signOut(refreshToken);
    response.clearCookie(REFRESH_COOKIE_NAME, this.getRefreshCookieOptions());
  }

  @Get('myUserInfo')
  async getMyUserInfo(@CurrentUser() user: User) {
    return user;
  }

  @Public()
  @Post('refreshToken')
  async refreshToken(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.assertTrustedOrigin(request);
    const refreshToken = this.getRefreshToken(request);
    if (!refreshToken) throw new UnauthorizedException();
    const tokens = await this.authorizationService.refreshToken(refreshToken);
    this.setRefreshCookie(response, tokens.refreshToken);
    return { accessToken: tokens.accessToken, expiresIn: tokens.expiresIn };
  }

  private assertTrustedOrigin(request: Request) {
    const webOrigin = this.configService.getOrThrow<string>('WEB_ORIGIN');
    if (request.get('origin') !== webOrigin) throw new ForbiddenException();
  }

  private getRefreshToken(request: Request): string | undefined {
    const cookies = request.cookies as Record<string, unknown> | undefined;
    const token = cookies?.[REFRESH_COOKIE_NAME];
    return typeof token === 'string' && token.length > 0 ? token : undefined;
  }

  private getRefreshCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    };
  }

  private setRefreshCookie(response: Response, refreshToken: string): void {
    response.cookie(REFRESH_COOKIE_NAME, refreshToken, {
      ...this.getRefreshCookieOptions(),
      maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    });
  }
}
