import { z } from "zod";

export const credentialsSchema = z.object({
  username: z
    .string()
    .min(3, "At least 3 characters")
    .max(20, "At most 20 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Letters, numbers and _ only"),
  password: z.string().min(8, "At least 8 characters"),
});

export type Credentials = z.infer<typeof credentialsSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Required"),
  newPassword: z.string().min(8, "At least 8 characters"),
});

export const settingsSchema = z.object({
  sound: z.boolean().default(true),
  ttsRate: z.number().min(0.5).max(1.5).default(1),
  accentStrict: z.boolean().default(false),
  questionsPerRun: z.union([z.literal(8), z.literal(10), z.literal(15)]).default(10),
  reducedMotion: z.boolean().default(false),
});

export type GameSettings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: GameSettings = {
  sound: true,
  ttsRate: 1,
  accentStrict: false,
  questionsPerRun: 10,
  reducedMotion: false,
};

/** Parse a user's stored settings JSON, falling back to defaults for any missing/invalid field. */
export function parseSettings(json: string | null | undefined): GameSettings {
  try {
    return settingsSchema.parse({ ...DEFAULT_SETTINGS, ...JSON.parse(json || "{}") });
  } catch {
    return DEFAULT_SETTINGS;
  }
}
