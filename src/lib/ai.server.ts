import { generateResponse, GatewayError, PaymentRequiredError, RateLimitError } from "@lovable.dev/ai-gateway";

type Part = { type: "input_text"; text: string } | { type: "input_image"; image_url: string; detail: "auto" };

/** Ask the model for strict JSON matching `schema`. Server-only. */
export async function askJson<T>(opts: { name: string; schema: Record<string, unknown>; instructions: string; parts: Part[] }): Promise<T> {
  try {
    const res = await generateResponse({
      model: "openai/gpt-6-astra",
      instructions: opts.instructions,
      input: [{ role: "user", content: opts.parts }],
      text: { format: { type: "json_schema", name: opts.name, schema: opts.schema, strict: true } },
      store: false,
    });
    let text = "";
    for (const item of res.output ?? []) {
      if (item.type === "message") {
        for (const c of item.content) {
          if (c.type === "output_text") text += c.text;
          if (c.type === "refusal") throw new Error("The AI declined to process this request.");
        }
      }
    }
    if (!text) throw new Error("The AI returned an empty answer. Please try again.");
    return JSON.parse(text) as T;
  } catch (e) {
    if (e instanceof PaymentRequiredError) throw new Error("AI credits are used up. Add credits in your workspace to keep using AI features.");
    if (e instanceof RateLimitError) throw new Error("The AI is busy right now. Please wait a moment and try again.");
    if (e instanceof GatewayError) {
      console.error("AI gateway error", e.code, e.ids);
      throw new Error("The AI service couldn't complete this request. Please try again.");
    }
    throw e;
  }
}
