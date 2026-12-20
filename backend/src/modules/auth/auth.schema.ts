import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(10).max(128),
  displayName: z.string().trim().min(2).max(80),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});

export const refreshSchema = z.object({ refreshToken: z.string().min(40).max(300) });
export const logoutSchema = refreshSchema;
export const emailRequestSchema = z.object({ email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()) });
export const passwordResetSchema = z.object({ token: z.string().min(32).max(200), password: z.string().min(10).max(128) });
export const passwordResetFormSchema = passwordResetSchema.extend({ confirmPassword: z.string().min(10).max(128) })
  .refine((value) => value.password === value.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match.' });
export const emailVerificationSchema = z.object({ token: z.string().min(32).max(200) });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
