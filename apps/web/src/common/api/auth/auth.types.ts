import { z } from 'zod';

const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Введи корректный адрес почты'));

export const userSchema = z.object({
  id: z.uuid(),
  displayName: z.string().trim().nonempty('Укажи имя'),
});

export const userSignUpSchema = userSchema
  .extend({
    password: z.string().min(15, 'Минимум 15 символов').max(128, 'Максимум 128 символов'),
    email: emailSchema,
  })
  .omit({ id: true });

export const authenticatedUserSchema = userSchema.extend({
  sessionId: z.uuid(),
});

export const authTokensSchema = z.object({
  accessToken: z.string().nonempty(),
  expiresIn: z.number().int().positive(),
});

export const userSignInSchema = userSignUpSchema.omit({ displayName: true });

export type User = z.infer<typeof userSchema>;

export type AuthTokens = z.infer<typeof authTokensSchema>;

export type AuthenticatedUser = z.infer<typeof authenticatedUserSchema>;

export type SignInUserDto = z.infer<typeof userSignInSchema>;

export type SignUpUserDto = z.infer<typeof userSignUpSchema>;
