import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { UsersService } from '@api/users/users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async findAllUsers() {
    return await this.usersService.findAllUsers();
  }

  @Get(':id')
  async findUserById(@Param('id', ParseUUIDPipe) id: string) {
    return await this.usersService.findUserById(id);
  }
}
