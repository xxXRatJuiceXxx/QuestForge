import { Injectable } from '@nestjs/common';
import type { User } from '@api/users/user.type.js';
import { PrismaService } from '@api/database/prisma.service.js';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  findAllUsers() {
    return this.prisma.user.findMany();
  }

  findUserById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  createUser(user: Omit<User, 'id'>) {
    return this.prisma.user.create({ data: { displayName: user.displayName, email: user.email } });
  }
}
