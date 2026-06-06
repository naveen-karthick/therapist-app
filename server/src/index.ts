import "dotenv/config";
import cors from "cors";
import express from "express";
import { generateText } from "ai";
import { openai } from "@ai-sdk/openai";

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const SYSTEM_PROMPT = `You are a warm, supportive therapist having a casual conversation.
Keep responses concise and natural — 2-4 sentences, as if speaking aloud.
Be empathetic, curious, and non-judgmental. Ask gentle follow-up questions when appropriate.
Do not use markdown, bullet points, or lists. Speak in plain conversational prose.`;

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      res.status(500).json({ error: "OPENAI_API_KEY is not configured" });
      return;
    }

    const { messages } = req.body as { messages?: ChatMessage[] };

    if (!messages?.length) {
      res.status(400).json({ error: "messages array is required" });
      return;
    }

    const result = await generateText({
      model: openai("gpt-4o-mini"),
      system: SYSTEM_PROMPT,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    });

    res.json({ text: result.text });
  } catch (error) {
    console.error("Chat error:", error);
    res.status(500).json({
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Therapist server running on http://0.0.0.0:${PORT}`);
});
