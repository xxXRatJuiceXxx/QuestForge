import { Body, Controller, Post, Res } from '@nestjs/common';
import { type SignInUserDto, userSignInSchema, type SignUpUserDto, userSignUpSchema } from '@api/schemas/userSchema.js';
import { AuthorizationService } from '@api/authorization/authorization.service.js';
import { Public } from '@nestjs/authentication';
import type { Response } from 'express';

@Controller('auth')
export class AuthorizationController {
  constructor(private readonly authorizationService: AuthorizationService) {}

  @Public()
  @Post('signUp')
  async signUp(@Body({ schema: userSignUpSchema }) user: SignUpUserDto) {
    return await this.authorizationService.signUp(user);
  }
  @Public()
  @Post('signIn')
  async signIn(@Res({ passthrough: true }) response: Response, @Body({ schema: userSignInSchema }) user: SignInUserDto) {
    const tokens = await this.authorizationService.signIn(user);
    response.cookie('refresh_tokeen', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return {
      accessToken: tokens.accessToken,
      expiresIn: tokens.expiresIn,
    };
  }
}
