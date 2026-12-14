import { Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { UsersService } from '@api/users/users.service.js';
import { User } from '@api/users/user.type.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  findAllUsers() {
    return this.usersService.findAllUsers();
  }

  @Get(':id')
  findUserById(@Param('id') id: string) {
    const result = this.usersService.findUserById(id);
    if (!result) throw new NotFoundException('Пользователь не найден');
    return result;
  }

  @Post()
  createUser(@Body() user: Omit<User, 'id'>) {
    return this.usersService.createUser(user);
  }
}
