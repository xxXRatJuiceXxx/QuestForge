import { z } from 'zod';

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

export const userSchema = z.object({
  displayName: z.string().trim().nonempty(),
  email: emailSchema,
});

export type UserDto = z.infer<typeof userSchema>;

export const userSignUpSchema = userSchema.extend({
  password: z.string().min(15).max(128),
});

export const userSignInSchema = userSignUpSchema.omit({ displayName: true });

export const signUpUserDataSchema = userSchema.extend({
  passwordHash: z.string(),
});

export type SignInUserDto = z.infer<typeof userSignInSchema>;

export type SignUpUserDto = z.infer<typeof userSignUpSchema>;

export type SignUpUserDataDto = z.infer<typeof signUpUserDataSchema>;
