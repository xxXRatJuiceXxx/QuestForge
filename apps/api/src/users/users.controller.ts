import {Controller, Get, NotFoundException, Param} from '@nestjs/common';
import {UsersService} from "./users.service.js";

@Controller("users")
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Get()
    findAll() {
        return this.usersService.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        const result = this.usersService.findOne(id);
        if (!result) throw new NotFoundException('Пользователь не найден');
        return result;
    }
}
