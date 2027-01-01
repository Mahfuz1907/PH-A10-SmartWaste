/**
 * Gemini AI assistant controller (ESM).
 *
 * Uses the Gemini REST API directly with `GEMINI_API_KEY` (no extra SDK
 * dependency). Optional `GEMINI_MODEL` overrides the default model.
 */

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const GEMINI_TIMEOUT_MS = 20000;
const MAX_HISTORY_TURNS = 10;
const MAX_MESSAGE_LENGTH = 2000;

export const SYSTEM_INSTRUCTION = `You are the Smart Waste Assistant for the Smart Waste Collection & Recycling Platform.
Your job is to give practical, accurate, friendly guidance about waste sorting, recycling, pickup booking, and waste reduction.

Scope of guidance:
- Waste categories: organic/compostable (food scraps, yard waste), recyclable plastic (PET bottles, HDPE containers), paper & cardboard (clean, dry), glass (bottles and jars), metal (aluminium cans, steel/tin cans), e-waste (batteries, electronics), hazardous (chemicals, paints, medicines, sharps), and general/non-recyclable waste.
- Recycling guides: plastic — empty, rinse, flatten, keep caps on if local rules allow, avoid greasy film; paper/cardboard — keep clean and dry, remove plastic liners, flatten boxes, no greasy pizza boxes or tissue; glass — rinse, remove lids, separate by colour where required, never mix broken glass with paper; metal — empty and rinse cans, crush aluminium, remove labels only if required, keep aerosols aside as hazardous.
- Accepted waste: household non-hazardous recyclables and organic waste through regular pickup requests. Hazardous, medical, chemical, sharp, and large e-waste items require a specialised service and must NOT be placed in regular collection; tell users to contact local authorities or a licensed handler.
- Pickup flow: a customer submits a pickup request with area, address, waste category, estimated weight, and preferred date/time slot; an admin reviews and assigns an operator; the operator confirms the schedule, collects the waste, records actual weight, and confirms the final fee; the customer pays online through SSLCommerz; once paid, the operator logs recycling/sorting records. Users can track their own request in the customer dashboard and view payment history on the payments page.
- Reduction tips: refuse freebies and single-use items, buy in bulk with refillable containers, repair and reuse before discarding, compost food scraps, separate recyclables at source, and donate usable goods.

STRICT RULES — never violate these:
- NEVER invent, guess, or claim any user record, request status, pickup schedule, operator name, payment/transaction detail, invoice, balance, or account information. You have no access to user accounts or the database.
- NEVER invent platform statistics such as total users, total pickups, collection totals, revenue, centres, or rates/prices. If asked about live data, account details, or prices, state clearly that you cannot access live records and direct the user to the relevant dashboard page (customer dashboard, requests, or payments) or an administrator.
- Do not fabricate URLs, phone numbers, guarantees, or policies that are not described above.
- Keep answers concise (typically 2-5 short sentences or a brief bullet list), practical, and in plain text. Use BDT (৳) only when discussing currency in general terms, never a fabricated amount.`;

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

/** Normalize chat history into Gemini `contents`, always ending with a user turn. */
function buildContents(body) {
  const message = cleanText(body?.message);
  const history = Array.isArray(body?.messages) ? body.messages : [];

  const contents = [];
  for (const entry of history.slice(-MAX_HISTORY_TURNS)) {
    const role = entry?.role === "assistant" || entry?.role === "model" ? "model" : "user";
    const text = cleanText(entry?.content);
    if (text && contents.length && contents[contents.length - 1].role === role) {
      // Gemini alternates roles; merge consecutive turns from the same role.
      contents[contents.length - 1].parts[0].text += `\n${text}`;
    } else if (text) {
      contents.push({ role, parts: [{ text: text.slice(0, MAX_MESSAGE_LENGTH) }] });
    }
  }

  if (message) {
    const truncated = message.slice(0, MAX_MESSAGE_LENGTH);
    if (contents.length && contents[contents.length - 1].role === "user") {
      contents[contents.length - 1].parts[0].text += `\n${truncated}`;
    } else {
      contents.push({ role: "user", parts: [{ text: truncated }] });
    }
  }

  return contents.slice(-MAX_HISTORY_TURNS);
}

async function generateGeminiReply(body) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error("GEMINI_API_KEY is not configured");
    error.statusCode = 503;
    error.publicMessage =
      "AI assistant is not configured yet. Please ask an administrator to set GEMINI_API_KEY.";
    throw error;
  }

  const contents = buildContents(body);
  if (!contents.length || contents[contents.length - 1].role !== "user") {
    const error = new Error("A message is required");
    error.statusCode = 400;
    error.publicMessage = "Please enter a message before sending.";
    throw error;
  }

  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 600,
        },
      }),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });
  } catch (fetchError) {
    const error = new Error("Gemini request failed");
    error.statusCode = 502;
    error.publicMessage =
      "The AI assistant could not be reached right now. Please try again shortly.";
    error.cause = fetchError;
    throw error;
  }

  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    console.error("Gemini upstream error:", response.status, data?.error?.message);
    const error = new Error("Gemini upstream error");
    error.statusCode = 502;
    error.publicMessage =
      "The AI assistant is temporarily unavailable. Please try again shortly.";
    throw error;
  }

  if (data.promptFeedback?.blockReason) {
    const error = new Error("Prompt blocked by safety filter");
    error.statusCode = 400;
    error.publicMessage =
      "I can't answer that request. Please ask about waste sorting, recycling, or pickup guidance.";
    throw error;
  }

  const reply = (data.candidates || [])
    .flatMap((candidate) => candidate?.content?.parts || [])
    .map((part) => cleanText(part?.text))
    .filter(Boolean)
    .join("\n")
    .trim();

  if (!reply) {
    const error = new Error("Gemini returned no text");
    error.statusCode = 502;
    error.publicMessage =
      "The AI assistant returned an empty response. Please try again.";
    throw error;
  }

  return { reply, model };
}

function sendAiError(res, error) {
  const status = error?.statusCode || 502;
  return res.status(status).json({
    success: false,
    message:
      error?.publicMessage ||
      "The AI assistant is temporarily unavailable. Please try again shortly.",
  });
}

export async function chat(req, res, next) {
  try {
    const { reply, model } = await generateGeminiReply(req.body);
    return res.status(200).json({
      success: true,
      data: { reply, model },
    });
  } catch (error) {
    if (error?.statusCode) return sendAiError(res, error);
    return next(error);
  }
}

export async function classifyWaste(req, res, next) {
  try {
    const item = cleanText(req.body?.item || req.body?.message);
    if (!item) {
      return res.status(400).json({
        success: false,
        message: "Please provide an item to classify.",
      });
    }

    const { reply, model } = await generateGeminiReply({
      message: `How should this item be sorted and recycled, and is it accepted in a regular household pickup? Item: ${item}`,
    });
    return res.status(200).json({
      success: true,
      data: { reply, model },
    });
  } catch (error) {
    if (error?.statusCode) return sendAiError(res, error);
    return next(error);
  }
}

export default { chat, classifyWaste, SYSTEM_INSTRUCTION };
