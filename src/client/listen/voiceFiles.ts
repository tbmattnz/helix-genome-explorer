// The optional recordings in the top-level voice/ folder, found when HELIX is built. The folder has its own notice
// (voice/NOTICE.md) and is not covered by the MIT licence. Delete the folder and build again: Listen is then hidden.
const files = import.meta.glob<string>("/voice/*.mp3", { eager: true, query: "?url", import: "default" });

/** The address of one recording, or null when it is not in this build. */
export const voiceFile = (name: string): string | null => files[`/voice/${name}`] ?? null;
export const HAS_RECORDINGS = Object.keys(files).length > 0;
