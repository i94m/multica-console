export type Tone = "cobalt" | "teal" | "amber" | "violet" | "rose" | "sky";

export const TONES: Tone[] = ["cobalt", "teal", "amber", "violet", "rose", "sky"];

export const TONE_VAR: Record<Tone, string> = {
  cobalt: "var(--cobalt)",
  teal: "var(--teal)",
  amber: "var(--amber)",
  violet: "var(--violet)",
  rose: "var(--rose)",
  sky: "var(--sky)",
};

export const TONE_CLASS: Record<Tone, string> = {
  cobalt: "tone-cobalt",
  teal: "tone-teal",
  amber: "tone-amber",
  violet: "tone-violet",
  rose: "tone-rose",
  sky: "tone-sky",
};

export const ICO_CLASS: Record<Tone, string> = {
  cobalt: "ico-cobalt",
  teal: "ico-teal",
  amber: "ico-amber",
  violet: "ico-violet",
  rose: "ico-rose",
  sky: "ico-sky",
};

function hashString(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function toneFor(name: string): Tone {
  return TONES[hashString(name || "?") % TONES.length];
}

export function toneClass(name: string): string {
  return TONE_CLASS[toneFor(name)];
}
