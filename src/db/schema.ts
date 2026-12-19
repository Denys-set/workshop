import { relations, sql } from "drizzle-orm";
import {
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/** Players. A username + password is the "game save" — log back in to continue. */
export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  xp: integer("xp").notNull().default(0),
  level: integer("level").notNull().default(1),
  hearts: integer("hearts").notNull().default(5),
  streakCount: integer("streak_count").notNull().default(0),
  lastPlayedAt: text("last_played_at"),
  settings: text("settings").notNull().default("{}"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
});

/** The verb dictionary. Regular forms come from the rule engine; irregulars from `conjugations`. */
export const verbs = sqliteTable("verbs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  infinitive: text("infinitive").notNull().unique(),
  english: text("english").notNull(),
  russian: text("russian").notNull().default(""),
  group: text("group").notNull(), // "-are" | "-ere" | "-ire"
  isIrregular: integer("is_irregular", { mode: "boolean" }).notNull().default(false),
  isReflexive: integer("is_reflexive", { mode: "boolean" }).notNull().default(false),
  isc: integer("isc", { mode: "boolean" }).notNull().default(false), // -ire verbs taking -isc-
  aux: text("aux").notNull().default("avere"), // passato prossimo auxiliary: "avere" | "essere"
  frequencyRank: integer("frequency_rank").notNull(),
});

/** Stored forms for irregular verbs (and participles). Always override the rule engine. */
export const conjugations = sqliteTable("conjugations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  verbId: integer("verb_id")
    .notNull()
    .references(() => verbs.id, { onDelete: "cascade" }),
  mood: text("mood").notNull(), // "indicativo" | "condizionale" | "congiuntivo" | "participio"
  tense: text("tense").notNull(),
  person: text("person").notNull(), // "1s".."3p" or "ms" for participle
  form: text("form").notNull(),
});

/** The ordered level map. Later levels raise difficulty (tense, verb group, input mode). */
export const gameLevels = sqliteTable("game_levels", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  order: integer("order").notNull().unique(),
  title: text("title").notNull(),
  mood: text("mood").notNull(),
  tense: text("tense").notNull(),
  verbGroup: text("verb_group").notNull(), // "-are"|"-ere"|"-ire"|"irregular"|"mixed"
  mode: text("mode").notNull(), // "type" | "fill_blank" | "multiple_choice"
  requiredXp: integer("required_xp").notNull().default(0),
  description: text("description").notNull(),
});

/** Spaced-repetition state, one row per (user, verb, tense, person) the player has seen. */
export const userProgress = sqliteTable(
  "user_progress",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    verbId: integer("verb_id")
      .notNull()
      .references(() => verbs.id, { onDelete: "cascade" }),
    tense: text("tense").notNull(),
    person: text("person").notNull(),
    mastery: integer("mastery").notNull().default(0), // 0..5
    ease: real("ease").notNull().default(2.5),
    intervalDays: real("interval_days").notNull().default(0),
    nextReviewAt: text("next_review_at"),
    correctCount: integer("correct_count").notNull().default(0),
    wrongCount: integer("wrong_count").notNull().default(0),
  },
  (t) => ({
    itemIdx: uniqueIndex("progress_item_idx").on(
      t.userId,
      t.verbId,
      t.tense,
      t.person
    ),
  })
);

/** Best result per (user, level) for stars/unlocks. */
export const levelResults = sqliteTable("level_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  levelId: integer("level_id")
    .notNull()
    .references(() => gameLevels.id, { onDelete: "cascade" }),
  score: integer("score").notNull(),
  accuracy: real("accuracy").notNull(),
  maxCombo: integer("max_combo").notNull(),
  stars: integer("stars").notNull(),
  finishedAt: text("finished_at").notNull(),
});

/** Unlocked achievements, idempotent per (user, key). */
export const achievements = sqliteTable(
  "achievements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    unlockedAt: text("unlocked_at").notNull(),
  },
  (t) => ({
    achIdx: uniqueIndex("ach_user_key_idx").on(t.userId, t.key),
  })
);

export const usersRelations = relations(users, ({ many }) => ({
  progress: many(userProgress),
  results: many(levelResults),
  achievements: many(achievements),
}));

export const verbsRelations = relations(verbs, ({ many }) => ({
  conjugations: many(conjugations),
  progress: many(userProgress),
}));

export const conjugationsRelations = relations(conjugations, ({ one }) => ({
  verb: one(verbs, {
    fields: [conjugations.verbId],
    references: [verbs.id],
  }),
}));

export type User = typeof users.$inferSelect;
export type Verb = typeof verbs.$inferSelect;
export type Conjugation = typeof conjugations.$inferSelect;
export type GameLevel = typeof gameLevels.$inferSelect;
export type UserProgress = typeof userProgress.$inferSelect;
export type LevelResult = typeof levelResults.$inferSelect;
export type Achievement = typeof achievements.$inferSelect;
