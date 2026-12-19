"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession } from "@/lib/auth/session";
import { credentialsSchema, type Credentials } from "@/lib/validation";

type ActionResult = { error: string } | void;

export async function register(data: Credentials): Promise<ActionResult> {
  const parsed = credentialsSchema.safeParse(data);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const { username, password } = parsed.data;

  const existing = db.select().from(users).where(eq(users.username, username)).get();
  if (existing) return { error: "That username is taken" };

  const passwordHash = await hashPassword(password);
  const created = db
    .insert(users)
    .values({ username, passwordHash, lastPlayedAt: new Date().toISOString() })
    .returning({ id: users.id })
    .get();

  await createSession(created.id);
  redirect("/map");
}

export async function login(data: Credentials): Promise<ActionResult> {
  const parsed = credentialsSchema.safeParse(data);
  // Generic message — never reveal which field was wrong.
  if (!parsed.success) return { error: "Invalid credentials" };
  const { username, password } = parsed.data;

  const user = db.select().from(users).where(eq(users.username, username)).get();
  if (!user) return { error: "Invalid credentials" };

  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) return { error: "Invalid credentials" };

  db.update(users).set({ lastPlayedAt: new Date().toISOString() }).where(eq(users.id, user.id)).run();
  await createSession(user.id);
  redirect("/map");
}

export async function logout(): Promise<void> {
  destroySession();
  redirect("/");
}
