import { Module } from '@nestjs/common';
import {UsersController} from "./users.controller.js";

@Module({
    imports: [],
    controllers: [UsersController],
})
export class UsersModule {}
