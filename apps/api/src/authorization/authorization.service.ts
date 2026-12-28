import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ResourceConflictError } from '@api/common/errors/resource-conflict.error.js';
import { UsersService } from '@api/users/users.service.js';
import { SignInUserDto, SignUpUserDto } from '@api/users/schemas/userSchema.js';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { isEmailUniqueConflict } from '@api/authorization/authorization.service.utils.js';
import { randomUUID } from 'node:crypto';

@Injectable()
export class AuthorizationService {
  constructor(
    private userService: UsersService,
    private tokenService: TokenService,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async signUp(user: SignUpUserDto) {
    const passwordHash = await this.passwordHasher.hash(user.password);
    return this.userService
      .createRegisteredUser({
        displayName: user.displayName,
        email: user.email,
        passwordHash,
      })
      .catch((error: unknown) => {
        if (isEmailUniqueConflict(error)) throw new ResourceConflictError('Email уже используется', { cause: error });
        throw error;
      });
  }

  async signIn(user: SignInUserDto) {
    const userByEmail = await this.userService.findUserForAuthByEmail(user.email);
    if (!userByEmail || !userByEmail.passwordHash) throw new UnauthorizedException();
    const checkPasswordResult = await this.passwordHasher.verify(user.password, userByEmail.passwordHash);
    if (!checkPasswordResult) throw new UnauthorizedException();
    const sessionId = randomUUID();
    return this.tokenService.issue(userByEmail.id, {
      method: 'password',
      claims: { sessionId },
    });
  }

  async signOut(refreshToken: string) {
    return await this.tokenService.revoke(refreshToken);
  }

  refreshToken(refreshToken: string) {
    return this.tokenService.refresh(refreshToken);
  }
}
