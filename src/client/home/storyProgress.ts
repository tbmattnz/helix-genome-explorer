import { LAST_STOP } from "../../shared/journey";

// How far someone got through the story, kept in this browser only (never sent anywhere).
export const STORY_KEY = "helix-story";
export type StoryProgress = { stop: number } | null;

/** Part-finished: past the first stop and not yet at the last one. */
/** The last stop the story saved (also read by Home when the browser cannot keep it). */
export const lastStorySave: { value: StoryProgress; ok: boolean | null } = { value: null, ok: null };

export const partFinished = (p: StoryProgress) => !!p && p.stop > 0 && p.stop < LAST_STOP;
