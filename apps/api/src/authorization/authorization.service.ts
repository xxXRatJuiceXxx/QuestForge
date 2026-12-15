import { Injectable } from '@nestjs/common';
import { UsersService } from '@api/users/users.service.js';
import { userRegisterSchema } from '@api/schemas/userSchema.js';
import { z } from 'zod';

@Injectable()
export class AuthorizationService {
  constructor(private userService: UsersService) {}

  register(user: z.infer<typeof userRegisterSchema>) {
    return this.userService.createUser(user);
  }
}
