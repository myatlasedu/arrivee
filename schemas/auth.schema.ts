import { z } from "zod";

export const loginSchema = {
  email: z.email("Enter a valid email address, like name@school.org"),
  password: z.string().min(1, "Enter your password"),
};

export type LoginInput = { [K in keyof typeof loginSchema]: string };
