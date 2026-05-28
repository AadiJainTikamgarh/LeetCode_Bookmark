import { cookies } from "next/headers";

export async function checkAuth(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("leetcode_auth")?.value;
    const masterPassword = process.env.MASTER_PASSWORD || "dev123";
    return token === masterPassword;
  } catch {
    return false;
  }
}
