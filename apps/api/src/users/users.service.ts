import { Injectable } from '@nestjs/common';
import { PrismaService } from '@api/database/prisma.service.js';
import { SignUpUserDataDto, UserDto } from '@api/schemas/userSchema.js';
import { authUserSelect, publicUserSelect } from '@api/users/user.projection.js';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  findAllUsers() {
    return this.prisma.user.findMany({
      select: publicUserSelect,
    });
  }

  findUserById(id: string) {
    return this.prisma.user.findUnique({ select: publicUserSelect, where: { id } });
  }

  createUser(user: UserDto) {
    return this.prisma.user.create({ select: publicUserSelect, data: { displayName: user.displayName } });
  }

  findUserForAuthByEmail(email: string) {
    return this.prisma.user.findUnique({ select: authUserSelect, where: { email } });
  }

  createRegisteredUser(user: SignUpUserDataDto) {
    return this.prisma.user.create({
      select: publicUserSelect,
      data: {
        displayName: user.displayName,
        email: user.email,
        passwordHash: user.passwordHash,
      },
    });
  }
}
