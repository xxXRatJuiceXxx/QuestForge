import { Body, Controller, Post } from '@nestjs/common';
import { z } from 'zod';
import { UsersService } from '@api/users/users.service.js';
import { userRegisterSchema } from '@api/schemas/userSchema.js';

@Controller('auth')
export class AuthorizationController {
  constructor(private readonly usersService: UsersService) {}

  @Post('register')
  async registerUser(@Body({ schema: userRegisterSchema }) user: z.infer<typeof userRegisterSchema>) {
    return await this.usersService.createUser(user);
  }
}
