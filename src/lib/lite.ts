export const LITE_COOKIE = "carrera_lite";

/** Lite mode is on when chosen explicitly or when the browser asks to save data. */
export function isLite(
  cookieValue: string | undefined,
  saveData: string | null,
) {
  if (cookieValue === "1") return true;
  if (cookieValue === "0") return false;
  return saveData?.toLowerCase() === "on";
}
