const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,30}$/;

export const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "official",
  "support",
  "help",
  "contact",
  "sakemem",
  "api",
  "auth",
  "login",
  "logout",
  "signup",
  "signin",
  "register",
  "records",
  "record",
  "settings",
  "setting",
  "onboarding",
  "changelog",
  "profile",
  "profiles",
  "privacy",
  "terms",
  "about",
  "legal",
  "forgot-password",
  "reset-password",
  "account",
  "static",
  "assets",
  "icons",
  "serwist",
  "sitemap",
  "robots",
  "root",
  "system",
  "staff",
  "security",
  "status",
  "info",
  "null",
  "undefined",
]);

export function isReservedUsername(username: string): boolean {
  return RESERVED_USERNAMES.has(username.trim().toLowerCase());
}

export function validateUsernameFormat(username: string): string | null {
  const trimmed = username.trim();
  if (!trimmed) {
    return "ユーザー名を入力してください。";
  }
  if (!USERNAME_PATTERN.test(trimmed)) {
    return "ユーザー名は3〜30文字の英数字・ハイフン・アンダースコアのみ使用できます。";
  }
  if (isReservedUsername(trimmed)) {
    return "このユーザー名は予約されているため使用できません。";
  }
  return null;
}

export function normalizeUsername(username: string): string {
  return username.trim();
}
