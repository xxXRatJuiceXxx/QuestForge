import { z } from 'zod';

export const createUserSchema = z.object({
  displayName: z.string().min(3).trim().nonempty(),
});

export type UserDto = z.infer<typeof createUserSchema>;

export const userRegisterSchema = createUserSchema.extend({
  email: z.email().min(3).trim().lowercase(),
  password: z.string().min(15).max(128),
});

export type RegisterUserDto = z.infer<typeof userRegisterSchema>;
