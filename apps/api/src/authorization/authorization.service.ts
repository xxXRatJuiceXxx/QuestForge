import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '@api/users/users.service.js';
import { SignInUserDto, SignUpUserDto } from '@api/schemas/userSchema.js';
import { PasswordHasher } from '@nestjs/authentication';
import { Prisma } from '@api/generated/prisma/client.js';

function isEmailUniqueConflict(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return false;
  }

  const adapterError = error.meta?.driverAdapterError;
  if (typeof adapterError !== 'object' || adapterError === null || !('cause' in adapterError)) {
    return false;
  }

  const cause = adapterError.cause;
  if (typeof cause !== 'object' || cause === null || !('constraint' in cause)) {
    return false;
  }

  const constraint = cause.constraint;
  return typeof constraint === 'object' && constraint !== null && 'index' in constraint && constraint.index === 'users_email_key';
}

@Injectable()
export class AuthorizationService {
  constructor(
    private userService: UsersService,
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
        if (isEmailUniqueConflict(error)) throw new ConflictException('Email уже используется');
        throw error;
      });
  }

  async signIn(user: SignInUserDto) {
    const userByEmail = await this.userService.findUserForAuthByEmail(user.email);
    if (!userByEmail || !userByEmail.passwordHash) throw new UnauthorizedException();
    const checkPasswordResult = await this.passwordHasher.verify(user.password, userByEmail.passwordHash);
    if (!checkPasswordResult) throw new UnauthorizedException();
    return userByEmail.id;
  }
}
