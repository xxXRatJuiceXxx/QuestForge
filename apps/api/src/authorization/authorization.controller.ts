import { Body, Controller, Post } from '@nestjs/common';
import { type RegisterUserDto, userRegisterSchema } from '@api/schemas/userSchema.js';
import { AuthorizationService } from '@api/authorization/authorization.service.js';

@Controller('auth')
export class AuthorizationController {
  constructor(private readonly authorizationService: AuthorizationService) {}

  @Post('register')
  async registerUser(@Body({ schema: userRegisterSchema }) user: RegisterUserDto) {
    return await this.authorizationService.register(user);
  }
}
