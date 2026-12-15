import { Injectable } from '@nestjs/common';
import { UsersService } from '@api/users/users.service.js';
import { RegisterUserDto } from '@api/schemas/userSchema.js';

@Injectable()
export class AuthorizationService {
  constructor(private userService: UsersService) {}

  register(user: RegisterUserDto) {
    return this.userService.createUser(user);
  }
}
