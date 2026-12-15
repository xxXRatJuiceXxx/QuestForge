import { Injectable } from '@nestjs/common';
import { UsersService } from '@api/users/users.service.js';
import { RegisterUserDto } from '@api/schemas/userSchema.js';
import { PasswordHasher } from '@nestjs/authentication';

@Injectable()
export class AuthorizationService {
  constructor(
    private userService: UsersService,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(user: RegisterUserDto) {
    const passwordHash = await this.passwordHasher.hash(user.password);
    return this.userService.createRegisteredUser({
      displayName: user.displayName,
      email: user.email,
      passwordHash,
    });
  }
}
