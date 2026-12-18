import { Body, Controller, Post } from '@nestjs/common';
import { type SignInUserDto, userSignInSchema, type SignUpUserDto, userSignUpSchema } from '@api/schemas/userSchema.js';
import { AuthorizationService } from '@api/authorization/authorization.service.js';

@Controller('auth')
export class AuthorizationController {
  constructor(private readonly authorizationService: AuthorizationService) {}

  @Post('signUp')
  async signUp(@Body({ schema: userSignUpSchema }) user: SignUpUserDto) {
    return await this.authorizationService.signUp(user);
  }

  @Post('signIn')
  async signIn(@Body({ schema: userSignInSchema }) user: SignInUserDto) {
    return await this.authorizationService.signIn(user);
  }
}
