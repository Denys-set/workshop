"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button, Card, Input, Label } from "@/components/ui";
import { credentialsSchema, type Credentials } from "@/lib/validation";

export function AuthForm({
  mode,
  action,
}: {
  mode: "login" | "register";
  action: (data: Credentials) => Promise<{ error: string } | void>;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Credentials>({ resolver: zodResolver(credentialsSchema) });
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const isLogin = mode === "login";

  const onSubmit = (data: Credentials) => {
    setServerError(null);
    startTransition(async () => {
      const res = await action(data);
      if (res?.error) setServerError(res.error);
    });
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <Card className="w-full max-w-sm">
        <h1 className="mb-1 text-2xl font-black">
          {isLogin ? "Bentornato!" : "Crea un account"}
        </h1>
        <p className="mb-6 text-sm text-ink/60">
          {isLogin
            ? "Log in to continue your game."
            : "Pick a username and password to save your progress."}
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              autoFocus
              autoComplete="username"
              {...register("username")}
            />
            {errors.username && (
              <p className="mt-1 text-sm text-rosso">{errors.username.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete={isLogin ? "current-password" : "new-password"}
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1 text-sm text-rosso">{errors.password.message}</p>
            )}
          </div>

          {serverError && (
            <p className="rounded-lg bg-rosso/10 px-3 py-2 text-sm text-rosso">
              {serverError}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "..." : isLogin ? "Log in" : "Start playing"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-ink/60">
          {isLogin ? (
            <>
              No account yet?{" "}
              <Link href="/register" className="font-semibold text-verde hover:underline">
                Register
              </Link>
            </>
          ) : (
            <>
              Already playing?{" "}
              <Link href="/login" className="font-semibold text-verde hover:underline">
                Log in
              </Link>
            </>
          )}
        </p>
      </Card>
    </main>
  );
}
