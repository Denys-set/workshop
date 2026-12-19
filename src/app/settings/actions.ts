"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { levelResults, userProgress, users } from "@/db/schema";
import { requireUser } from "@/lib/auth/current-user";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { changePasswordSchema, settingsSchema, type GameSettings } from "@/lib/validation";

export async function updateSettings(next: GameSettings): Promise<{ error: string } | { ok: true }> {
  const user = await requireUser();
  const parsed = settingsSchema.safeParse(next);
  if (!parsed.success) return { error: "Invalid settings" };

  // Preserve unknown keys (e.g. lastDailyAt).
  let raw: Record<string, unknown> = {};
  try {
    raw = JSON.parse(user.settings || "{}");
  } catch {
    raw = {};
  }
  const merged = { ...raw, ...parsed.data };

  db.update(users).set({ settings: JSON.stringify(merged) }).where(eq(users.id, user.id)).run();
  revalidatePath("/settings");
  return { ok: true };
}

export async function changePassword(data: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ error: string } | { ok: true }> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const ok = await verifyPassword(user.passwordHash, parsed.data.currentPassword);
  if (!ok) return { error: "Current password is incorrect" };

  const hash = await hashPassword(parsed.data.newPassword);
  db.update(users).set({ passwordHash: hash }).where(eq(users.id, user.id)).run();
  return { ok: true };
}

export async function resetProgress(): Promise<{ ok: true }> {
  const user = await requireUser();
  db.delete(userProgress).where(eq(userProgress.userId, user.id)).run();
  db.delete(levelResults).where(eq(levelResults.userId, user.id)).run();
  db.update(users).set({ xp: 0, level: 1, hearts: 5 }).where(eq(users.id, user.id)).run();
  revalidatePath("/map");
  revalidatePath("/profile");
  return { ok: true };
}
