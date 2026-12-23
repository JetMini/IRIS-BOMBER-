/**
 * Strict Chat Profanity & Abuse Filter for IRIS BOMBER.
 * Blocks parental insults, genital/sexual slurs, and severe profanity in Thai & English.
 */
const BANNED_PATTERNS: RegExp[] = [
  // Thai parental insults & severe slurs
  /พ่อมึง/i,
  /แม่มึง/i,
  /พ่อง/i,
  /แม่ง/i,
  /เย็ด/i,
  /เหี้ย/i,
  /สัส/i,
  /สัตว์นรก/i,
  /ควย/i,
  /หี/i,
  /แตด/i,
  /จู๋/i,
  /กะหรี่/i,
  /อีดอก/i,
  /อีสัตว์/i,
  /ไอ้สัส/i,
  /ไอ้เหี้ย/i,
  /ไอ้ควาย/i,
  /สถุล/i,
  /ระยำ/i,
  /จัญไร/i,
  /ชาติหมา/i,
  /ลูกกะหรี่/i,
  // English severe profanity & genital/parental slurs
  /\bfuck/i,
  /\bmotherfucker/i,
  /\bbitch/i,
  /\bcunt/i,
  /\bdick\b/i,
  /\bcock\b/i,
  /\bpussy/i,
  /\bwhore\b/i,
  /\bslut\b/i,
  /\basshole/i,
  /\bson of a bitch/i,
];

export function containsProfanity(text: string): boolean {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return false;
  const compact = normalized.replace(/[\s._\-*]+/g, '');
  return BANNED_PATTERNS.some((re) => re.test(normalized) || re.test(compact));
}
