// Flue binds one gateway per provider. Give external chat its own provider so even agents
// using the exact same model keep their original gateway, logging and billing settings.
import { cloudflareBindingProvider } from "@flue/runtime/cloudflare/workers-ai";
import { assistantRoute, ASTRA, modelInfo, modelSpec } from "../../worker/agent/models.js";

const ID = "assistant-gateway";
export const chatModelSpec = (model) => model.startsWith("@cf/") ? modelSpec(model) : `${ID}/${model}`;

export function assistantProvider(env) {
  const { chat, gateway } = assistantRoute(env);
  if (chat.startsWith("@cf/")) return;
  const binding = cloudflareBindingProvider({ binding: env.AI, gateway });
  const models = binding.getModels().map((model) => ({ ...model, provider: ID }));
  // The pinned Pi catalog predates Astra 6.3. Without metadata Flue skips reasoning and compaction.
  if (chat === ASTRA && !models.some((m) => m.id === ASTRA)) {
    const { window, maxTokens, input, output, cacheRead, cacheWrite, tiers } = modelInfo(ASTRA);
    models.push({
      id: ASTRA, provider: ID, name: "GPT-6.3 Astra", api: "openai-responses", baseUrl: "",
      reasoning: true, input: ["text", "image"], contextWindow: window, maxTokens,
      cost: { input, output, cacheRead, cacheWrite, tiers }, thinkingLevelMap: { off: null, minimal: null },
    });
  }
  return { ...binding, id: ID, getModels: () => models, getAllModels: () => models };
}
