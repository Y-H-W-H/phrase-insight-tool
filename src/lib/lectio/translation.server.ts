import { streamResponse } from "@lovable.dev/ai-gateway";

export async function translationJson(instructions: string, input: unknown, schema: Record<string, unknown>) {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra", instructions, input: JSON.stringify(input),
    text: { format: { type: "json_schema", name: "bilingual_sentences", strict: true, schema } },
  });
  let text = ""; let completed = false;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") text += event.delta;
    if (event.type === "response.completed") completed = true;
  }
  if (!completed) throw new Error("Incomplete translation");
  return JSON.parse(text) as unknown;
}

const ids = { type: "array", items: { type: "integer" } };
export const translationSchema = {
  type: "object", additionalProperties: false, required: ["translations"], properties: {
    translations: { type: "array", items: { type: "object", additionalProperties: false, required: ["index", "pairs"], properties: {
      index: { type: "integer" }, pairs: { type: "array", items: { type: "object", additionalProperties: false, required: ["originalIds", "text"], properties: { originalIds: ids, text: { type: "string" } } } },
    } } },
  },
};
export const alignmentSchema = {
  type: "object", additionalProperties: false, required: ["confident", "pairs"], properties: {
    confident: { type: "boolean" }, pairs: { type: "array", items: { type: "object", additionalProperties: false, required: ["originalIds", "translationIds"], properties: { originalIds: ids, translationIds: ids } } },
  },
};
