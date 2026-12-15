import { z } from 'zod';

export const createUserSchema = z.object({
  displayName: z.string().trim().nonempty(),
});

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

export type UserDto = z.infer<typeof createUserSchema>;

export const userRegisterSchema = createUserSchema.extend({
  email: emailSchema,
  password: z.string().min(15).max(128),
});

export type RegisterUserDto = z.infer<typeof userRegisterSchema>;
