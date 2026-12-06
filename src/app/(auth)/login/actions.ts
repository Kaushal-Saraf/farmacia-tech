"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { normalisePhone, safeNext } from "@/lib/auth";
import { isLoginRole } from "./roles";
import { SIDE_COOKIE, SIDE_COOKIE_OPTIONS } from "@/lib/side";

/** `details` is the reason from Supabase, shown small under the error so a screenshot says what failed. */
export type AuthState = { error?: string; details?: string };

/** Supabase's reason, with any phone number masked (it goes to the server log too). */
function authDetails(error: { code?: string; status?: number; message: string }) {
  const message = error.message.replace(/\+?\d[\d\s-]{8,}\d/g, "[phone]").slice(0, 300);
  return `${error.code ?? "error"} (${error.status ?? "no status"}): ${message}`;
}

export async function sendOtp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const phone = normalisePhone(String(formData.get("phone") ?? ""));
  if (!phone) return { error: "Enter a valid 10-digit Indian mobile number." };
  const next = safeNext(formData.get("next"));
  const role = formData.get("role");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ phone });
  if (error) {
    const details = authDetails(error);
    console.error("[sendOtp]", details);
    if (error.status === 429 || error.code?.startsWith("over_")) {
      return { error: "Too many codes were asked for. Wait a few minutes, then try again.", details };
    }
    return { error: "We couldn't send the code. Please try again in a minute.", details };
  }

  const params = new URLSearchParams({ phone, next });
  if (isLoginRole(role)) params.set("role", role);
  redirect(`/login/verify?${params}`);
}

export async function verifyOtp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const phone = normalisePhone(String(formData.get("phone") ?? ""));
  const token = String(formData.get("otp") ?? "").replace(/\D/g, "");
  if (!phone) return { error: "Your phone number is missing. Please start again." };
  if (token.length !== 6) return { error: "Enter the 6-digit code." };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
  if (error) {
    const details = authDetails(error);
    console.error("[verifyOtp]", details);
    return { error: "That code is wrong or has expired.", details };
  }

  // The door used to sign in decides which side of the portal opens.
  const role = formData.get("role");
  if (isLoginRole(role)) (await cookies()).set(SIDE_COOKIE, role, SIDE_COOKIE_OPTIONS);
  redirect(safeNext(formData.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(SIDE_COOKIE);
  redirect("/");
}
