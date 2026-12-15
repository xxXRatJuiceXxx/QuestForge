import { z } from 'zod';

export const createUserSchema = z.object({
  displayName: z.string().min(3),
});


export const userRegisterSchema = z.object({
  displayName: z.string().min(3),
  email: z.string().min(3),
  password: z.string().min(8),
});
