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

export const registerUserDataSchema = userRegisterSchema.omit({ password: true }).extend({
  passwordHash: z.string(),
});

export type RegisterUserDto = z.infer<typeof userRegisterSchema>;

export type CreateRegisteredUserData = z.infer<typeof registerUserDataSchema>;
