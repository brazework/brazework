import type Anthropic from "@anthropic-ai/sdk";
import { claudeClient, claudeModel, claudeRoute } from "@/lib/claude";
import { COPILOT_MODEL } from "@/lib/copilot";

/** One short question to Torch that must come back in a set shape. The text, or null when Torch is off, slow,
 *  declines or is cut off: every caller has an answer of its own for that. */
export async function askTorchJson(ask: { system: string; user: string | Anthropic.ContentBlockParam[]; format: { type: "json_schema"; schema: Record<string, unknown> }; max?: number; timeout?: number; /** What it used, whether or not the answer was any good. */ spent?: (tokensIn: number, tokensOut: number) => void }): Promise<string | null> {
  const route = claudeRoute();
  if (route === "off") return null;
  try {
    const res = await (await claudeClient(route)).messages.create(
      { model: claudeModel(COPILOT_MODEL, route), max_tokens: ask.max ?? 3000, output_config: { effort: "low", format: ask.format }, system: ask.system, messages: [{ role: "user", content: ask.user }] },
      { timeout: ask.timeout ?? 25_000, maxRetries: 1 },
    );
    ask.spent?.(res.usage.input_tokens, res.usage.output_tokens);
    if (res.stop_reason !== "end_turn") return null;
    return res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  } catch (e) {
    console.error("[torch] short answer failed", e instanceof Error ? `${e.name}: ${e.message.slice(0, 300)}` : "error");
    return null;
  }
}
