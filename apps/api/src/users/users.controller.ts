import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { UsersService } from '@api/users/users.service.js';
import { createUserSchema } from '@api/schemas/userSchema.js';
import { z } from 'zod';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async findAllUsers() {
    return await this.usersService.findAllUsers();
  }

  @Get(':id')
  async findUserById(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.usersService.findUserById(id);
    if (!result) throw new NotFoundException('Пользователь не найден');
    return result;
  }

  @Post()
  async createUser(@Body({ schema: createUserSchema }) user: z.infer<typeof createUserSchema>) {
    return await this.usersService.createUser(user);
  }
}
