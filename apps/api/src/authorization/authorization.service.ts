import { Injectable } from '@nestjs/common';
import { UsersService } from '@api/users/users.service.js';
import { User } from '@api/users/user.type.js';

@Injectable()
export class AuthorizationService {
  constructor(private userService: UsersService) {}

  register(user: Omit<User, 'id'>) {
    return this.userService.createUser(user);
  }
}
