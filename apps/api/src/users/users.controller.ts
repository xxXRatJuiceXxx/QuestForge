import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { UsersService } from '@api/users/users.service.js';
import { User } from '@api/users/user.type.js';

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
  async createUser(@Body() user: Omit<User, 'id'>) {
    return await this.usersService.createUser(user);
  }
}
