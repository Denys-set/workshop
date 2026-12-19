// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppHeader } from "./app-header";
import type { User } from "@/db/schema";

const user: User = {
  id: 1,
  username: "player",
  passwordHash: "",
  xp: 0,
  streakCount: 0,
  lastPlayedAt: null,
  hearts: 5,
  settings: "{}",
  createdAt: new Date().toISOString(),
} as User;

describe("AppHeader nav (T12)", () => {
  it('renders a "Coach" link pointing at /coach', () => {
    render(<AppHeader user={user} />);

    const link = screen.getByRole("link", { name: "Coach" });
    expect(link).toHaveAttribute("href", "/coach");
  });
});
