import "server-only";
import { cookies } from "next/headers";
import { maskPhone } from "@/lib/phone";

const OTP_COOKIE = "carrera_otp_phone";
const MAX_AGE_SECONDS = 10 * 60;

/** The phone awaiting OTP verification lives in an httpOnly cookie, not the URL. */
export async function setPendingPhone(phone: string) {
  (await cookies()).set(OTP_COOKIE, phone, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function getPendingPhone(): Promise<string | null> {
  return (await cookies()).get(OTP_COOKIE)?.value ?? null;
}

export async function clearPendingPhone() {
  (await cookies()).delete(OTP_COOKIE);
}

export async function getMaskedPendingPhone(): Promise<string | null> {
  const phone = await getPendingPhone();
  return phone ? maskPhone(phone) : null;
}
