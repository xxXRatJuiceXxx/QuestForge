import { Injectable } from '@nestjs/common';
import { PrismaService } from '@api/database/prisma.service.js';
import { UserDto } from '@api/schemas/userSchema.js';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  findAllUsers() {
    return this.prisma.user.findMany();
  }

  findUserById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  createUser(user: UserDto) {
    return this.prisma.user.create({ data: { displayName: user.displayName } });
  }
}
