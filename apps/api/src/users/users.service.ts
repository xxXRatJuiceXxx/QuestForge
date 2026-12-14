import { Injectable } from '@nestjs/common';
import type { User } from '@api/users/user.type.js';
import { randomUUID } from 'crypto';

@Injectable()
export class UsersService {
  private readonly users: User[] = [
    {
      id: 'demo-user',
      displayName: 'Игрок',
    },
  ];

  findAllUsers(): User[] {
    return this.users;
  }

  findUserById(id: string): User | undefined {
    return this.findAllUsers().find(({ id: userId }) => userId === id);
  }

  createUser(user: Omit<User, 'id'>) {
    const newUser = { id: randomUUID(), displayName: user.displayName };
    this.users.push(newUser);
    return newUser;
  }
}
