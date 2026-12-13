import {Injectable} from "@nestjs/common";
import type { User } from './user.type.js';

@Injectable()
export class UsersService {
    findAll(): User[]{
        return [
            {
                "id": "demo-user",
                "displayName": "Игрок"
            }
        ];
    }

    findOne(id: string): User | undefined {
        return this.findAll().find(({id: userId}) => userId === id);
    }

}