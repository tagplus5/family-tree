// Exercise the installed Flue binding adapter without sending a network request.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { env, hookImports, scriptedAgent } from "./flue-harness.mjs";
import { assistantProvider, chatModelSpec } from "../agents/src/assistant-provider.js";
import { ASTRA, modelSpec } from "../worker/agent/models.js";
import { chatPrefix } from "../worker/agent/chat.js";

test("the assistant chooses its own gateway and rejects work queued under a previous route", async () => {
  const { parse } = createRequire(new URL("../agents/package.json", import.meta.url))("valibot");
  Object.assign(env, { AI_ASSISTANT_EXTERNAL: "chat", AI_ASSISTANT_GATEWAY_ID: "example", AI_MODEL_CHAT: ASTRA });
  const hook = hookImports();
  try {
    const { Assistant } = await import("../agents/src/agents/assistant.js");
    const render = (chatId) => scriptedAgent(Assistant, { chatId }, parse);
    assert.throws(() => render("chat-old"), /route changed/);
    const current = render(chatPrefix(env) + crypto.randomUUID());
    assert.equal(current.model, chatModelSpec(ASTRA));
    assert.ok(current.tools.includes("read_record_file"));
  } finally {
    hook.deregister();
  }
});

test("Astra streams tool calls through the assistant gateway only", async () => {
  const calls = [];
  const AI = { async run(...args) {
    calls.push(args);
    const item = { type: "function_call", id: "fc_example", call_id: "call_example", name: "read_page", arguments: "{}" };
    const events = [
      { type: "response.output_item.added", output_index: 0, item: { ...item, arguments: "" } },
      { type: "response.output_item.done", output_index: 0, item },
      { type: "response.completed", response: { status: "completed", output: [item],
        usage: { input_tokens: 1000, output_tokens: 100, total_tokens: 1100 } } },
    ];
    return new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "Content-Type": "text/event-stream" } });
  } };
  const env = { AI, AI_GATEWAY_ID: "shared", AI_ASSISTANT_GATEWAY_ID: "private", AI_MODEL_CHAT: ASTRA };
  assert.equal(assistantProvider(env), undefined);
  assert.equal(assistantProvider({ ...env, AI_ASSISTANT_EXTERNAL: "vision" }), undefined);
  const provider = assistantProvider({ ...env, AI_ASSISTANT_EXTERNAL: "chat" });
  const model = provider.getModels().find((m) => m.id === ASTRA);
  assert.equal(chatModelSpec(ASTRA), `${provider.id}/${ASTRA}`);
  assert.equal(model.provider, provider.id);
  assert.equal(modelSpec(ASTRA), `cloudflare/${ASTRA}`);
  assert.equal(chatModelSpec("@cf/example/chat"), "cloudflare/@cf/example/chat");
  const tool = { name: "read_page", description: "Read this page", parameters: { type: "object", properties: {} } };
  const result = await provider.streamSimple(model, { messages: [
    { role: "system", content: "Use the page tool.", toolsAdded: [tool] },
    { role: "user", content: "Read this page." },
  ] }, { reasoning: "low" }).result();
  assert.equal(result.stopReason, "toolUse", result.errorMessage);
  assert.equal(result.content[0].name, tool.name);
  assert.equal(result.usage.cost.total, 0.012);
  assert.equal(calls.length, 1);
  const [id, input, options] = calls[0];
  assert.equal(id, ASTRA);
  assert.equal(input.store, false);
  assert.equal(input.tools[0].name, tool.name);
  assert.equal(input.reasoning.effort, "low");
  assert.deepEqual(options.gateway, { id: "private", collectLog: false, skipCache: true });
});
