import { Injectable } from '@nestjs/common';
import { UsersService } from '@api/users/users.service.js';
import { SignInUserDto, SignUpUserDto } from '@api/schemas/userSchema.js';
import { PasswordHasher } from '@nestjs/authentication';

@Injectable()
export class AuthorizationService {
  constructor(
    private userService: UsersService,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async signUp(user: SignUpUserDto) {
    const passwordHash = await this.passwordHasher.hash(user.password);
    return this.userService.createRegisteredUser({
      displayName: user.displayName,
      email: user.email,
      passwordHash,
    });
  }

  async signIn(user: SignInUserDto) {
    const password = await this.userService.findUserForAuthByEmail(user.email);
    return await this.passwordHasher.verify(user.password, password?.passwordHash);
  }
}
