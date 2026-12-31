"use server";
import { checkSealNow } from "@/lib/seal-run";

export async function checkSignature(id: string) { return checkSealNow(String(id).slice(0, 64)); }
