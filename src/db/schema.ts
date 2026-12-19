import { relations, sql } from "drizzle-orm";
import {
  index,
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

/** Coach-mode practice prompts, one row per (tense, order) exercise slot. */
export const coachExercises = sqliteTable(
  "coach_exercises",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    tense: text("tense").notNull(),
    verbId: integer("verb_id")
      .notNull()
      .references(() => verbs.id, { onDelete: "cascade" }),
    person: text("person").notNull(),
    type: text("type").notNull(), // "single_word" | "full_sentence"
    prompt: text("prompt").notNull(),
    order: integer("order").notNull(),
  },
  (t) => ({
    tenseOrderIdx: uniqueIndex("coach_exercises_tense_order_idx").on(
      t.tense,
      t.order
    ),
    verbIdIdx: index("coach_exercises_verb_id_idx").on(t.verbId),
  })
);

/** Correct answer variants accepted for a coach exercise. */
export const coachAcceptedVariants = sqliteTable(
  "coach_accepted_variants",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => coachExercises.id, { onDelete: "cascade" }),
    variant: text("variant").notNull(),
  },
  (t) => ({
    exerciseIdIdx: index("coach_accepted_variants_exercise_id_idx").on(
      t.exerciseId
    ),
  })
);

/** Common wrong-answer variants for a coach exercise, categorized for targeted feedback. */
export const coachWrongVariants = sqliteTable(
  "coach_wrong_variants",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => coachExercises.id, { onDelete: "cascade" }),
    variant: text("variant").notNull(),
    category: text("category").notNull(), // 4 starter categories; "other" never stored
  },
  (t) => ({
    exerciseIdIdx: index("coach_wrong_variants_exercise_id_idx").on(
      t.exerciseId
    ),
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
  coachExercises: many(coachExercises),
}));

export const conjugationsRelations = relations(conjugations, ({ one }) => ({
  verb: one(verbs, {
    fields: [conjugations.verbId],
    references: [verbs.id],
  }),
}));

export const coachExercisesRelations = relations(
  coachExercises,
  ({ one, many }) => ({
    verb: one(verbs, {
      fields: [coachExercises.verbId],
      references: [verbs.id],
    }),
    acceptedVariants: many(coachAcceptedVariants),
    wrongVariants: many(coachWrongVariants),
  })
);

export const coachAcceptedVariantsRelations = relations(
  coachAcceptedVariants,
  ({ one }) => ({
    exercise: one(coachExercises, {
      fields: [coachAcceptedVariants.exerciseId],
      references: [coachExercises.id],
    }),
  })
);

export const coachWrongVariantsRelations = relations(
  coachWrongVariants,
  ({ one }) => ({
    exercise: one(coachExercises, {
      fields: [coachWrongVariants.exerciseId],
      references: [coachExercises.id],
    }),
  })
);

export type User = typeof users.$inferSelect;
export type Verb = typeof verbs.$inferSelect;
export type Conjugation = typeof conjugations.$inferSelect;
export type GameLevel = typeof gameLevels.$inferSelect;
export type UserProgress = typeof userProgress.$inferSelect;
export type LevelResult = typeof levelResults.$inferSelect;
export type Achievement = typeof achievements.$inferSelect;
export type CoachExercise = typeof coachExercises.$inferSelect;
export type CoachAcceptedVariant = typeof coachAcceptedVariants.$inferSelect;
export type CoachWrongVariant = typeof coachWrongVariants.$inferSelect;
