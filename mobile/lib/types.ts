export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export type AppStatus = "idle" | "listening" | "processing" | "speaking";
