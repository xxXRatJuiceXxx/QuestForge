import { Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '@api/common/errors/resource-not-found.error.js';
import { PrismaService } from '@api/database/prisma.service.js';
import { SignUpUserDb, UserDto } from '@api/users/schemas/userSchema.js';
import { authUserSelect, publicUserSelect } from '@api/users/user.projection.js';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  findAllUsers() {
    return this.prisma.user.findMany({
      select: publicUserSelect,
    });
  }

  async findUserById(id: string) {
    const user = await this.prisma.user.findUnique({ select: publicUserSelect, where: { id } });
    if (!user) throw new ResourceNotFoundError('Пользователь не найден');
    return user;
  }

  createUser(user: UserDto) {
    return this.prisma.user.create({ select: publicUserSelect, data: { displayName: user.displayName } });
  }

  findUserForAuthByEmail(email: string) {
    return this.prisma.user.findUnique({ select: authUserSelect, where: { email } });
  }

  createRegisteredUser(user: SignUpUserDb) {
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
