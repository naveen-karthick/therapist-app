import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Speech from "expo-speech";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";
import { sendChat } from "./lib/api";
import type { AppStatus, Message } from "./lib/types";

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const STATUS_LABELS: Record<AppStatus, string> = {
  idle: "Tap to start",
  listening: "Listening… pause when done",
  processing: "Thinking…",
  speaking: "Speaking…",
};

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState<AppStatus>("idle");
  const [isActive, setIsActive] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);

  const messagesRef = useRef<Message[]>([]);
  const transcriptRef = useRef("");
  const statusRef = useRef<AppStatus>("idle");
  const isActiveRef = useRef(false);

  const setConversationActive = useCallback((active: boolean) => {
    isActiveRef.current = active;
    setIsActive(active);
  }, []);

  const setAppStatus = useCallback((next: AppStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const startListening = useCallback(async () => {
    if (!isActiveRef.current || statusRef.current === "processing") return;

    const permissions =
      await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!permissions.granted) {
      setError("Microphone and speech recognition permissions are required.");
      setAppStatus("idle");
      setConversationActive(false);
      return;
    }

    transcriptRef.current = "";
    setLiveTranscript("");
    setError(null);

    ExpoSpeechRecognitionModule.start({
      lang: "en-US",
      interimResults: true,
      continuous: false,
      iosCategory: {
        category: "playAndRecord",
        categoryOptions: ["defaultToSpeaker", "allowBluetooth"],
        mode: "spokenAudio",
      },
    });
    setAppStatus("listening");
  }, [setAppStatus, setConversationActive]);

  const speakResponse = useCallback(
    (text: string) => {
      setAppStatus("speaking");
      Speech.speak(text, {
        language: "en-US",
        rate: 0.95,
        onDone: () => {
          if (isActiveRef.current) startListening();
          else setAppStatus("idle");
        },
        onStopped: () => {
          if (isActiveRef.current) startListening();
          else setAppStatus("idle");
        },
        onError: () => {
          setError("Failed to speak response.");
          if (isActiveRef.current) startListening();
          else setAppStatus("idle");
        },
      });
    },
    [setAppStatus, startListening],
  );

  const handleUserUtterance = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) {
        if (isActiveRef.current) startListening();
        else setAppStatus("idle");
        return;
      }

      const userMessage: Message = {
        id: createId(),
        role: "user",
        content: trimmed,
      };

      const nextMessages = [...messagesRef.current, userMessage];
      messagesRef.current = nextMessages;
      setMessages(nextMessages);
      setLiveTranscript("");
      setAppStatus("processing");

      try {
        const reply = await sendChat(nextMessages);
        const assistantMessage: Message = {
          id: createId(),
          role: "assistant",
          content: reply,
        };
        const withReply = [...nextMessages, assistantMessage];
        messagesRef.current = withReply;
        setMessages(withReply);
        speakResponse(reply);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
        if (isActiveRef.current) startListening();
        else setAppStatus("idle");
      }
    },
    [setAppStatus, speakResponse, startListening],
  );

  useSpeechRecognitionEvent("result", (event) => {
    const transcript = event.results[0]?.transcript ?? "";
    transcriptRef.current = transcript;
    setLiveTranscript(transcript);
  });

  useSpeechRecognitionEvent("end", () => {
    if (statusRef.current !== "listening") return;
    handleUserUtterance(transcriptRef.current);
  });

  useSpeechRecognitionEvent("error", (event) => {
    if (event.error === "aborted" || event.error === "no-speech") {
      if (isActiveRef.current && statusRef.current === "listening") {
        startListening();
      }
      return;
    }
    setError(event.message ?? event.error);
    setAppStatus("idle");
    setConversationActive(false);
  });

  const toggleConversation = async () => {
    if (isActiveRef.current) {
      setConversationActive(false);
      Speech.stop();
      ExpoSpeechRecognitionModule.abort();
      setAppStatus("idle");
      setLiveTranscript("");
      return;
    }

    setConversationActive(true);
    await startListening();
  };

  const statusColor =
    status === "listening"
      ? "#22c55e"
      : status === "processing"
        ? "#f59e0b"
        : status === "speaking"
          ? "#3b82f6"
          : "#94a3b8";

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <Text style={styles.title}>Therapist</Text>
        <Text style={styles.subtitle}>A calm space to talk things through</Text>
      </View>

      <FlatList
        style={styles.messages}
        contentContainerStyle={styles.messagesContent}
        data={messages}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Start a conversation. Speak naturally — when you pause, your words
            will be sent to the therapist.
          </Text>
        }
        renderItem={({ item }) => (
          <View
            style={[
              styles.bubble,
              item.role === "user" ? styles.userBubble : styles.assistantBubble,
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                item.role === "user"
                  ? styles.userBubbleText
                  : styles.assistantBubbleText,
              ]}
            >
              {item.content}
            </Text>
          </View>
        )}
      />

      {liveTranscript ? (
        <View style={styles.liveTranscript}>
          <Text style={styles.liveLabel}>You</Text>
          <Text style={styles.liveText}>{liveTranscript}</Text>
        </View>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.footer}>
        <View style={styles.statusRow}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={styles.statusText}>{STATUS_LABELS[status]}</Text>
          {status === "processing" ? (
            <ActivityIndicator size="small" color="#f59e0b" />
          ) : null}
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.button,
            isActive ? styles.stopButton : styles.startButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={toggleConversation}
        >
          <Text style={styles.buttonText}>
            {isActive ? "End session" : "Start talking"}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#f8fafc",
  },
  subtitle: {
    fontSize: 14,
    color: "#94a3b8",
    marginTop: 4,
  },
  messages: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
    gap: 12,
    flexGrow: 1,
  },
  empty: {
    color: "#64748b",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 48,
    paddingHorizontal: 16,
  },
  bubble: {
    maxWidth: "85%",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: "#1e40af",
  },
  assistantBubble: {
    alignSelf: "flex-start",
    backgroundColor: "#1e293b",
  },
  bubbleText: {
    fontSize: 16,
    lineHeight: 22,
  },
  userBubbleText: {
    color: "#eff6ff",
  },
  assistantBubbleText: {
    color: "#e2e8f0",
  },
  liveTranscript: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#1e293b",
    borderWidth: 1,
    borderColor: "#334155",
  },
  liveLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748b",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  liveText: {
    fontSize: 15,
    color: "#cbd5e1",
    fontStyle: "italic",
  },
  error: {
    color: "#f87171",
    fontSize: 13,
    textAlign: "center",
    marginHorizontal: 16,
    marginBottom: 8,
  },
  footer: {
    padding: 20,
    paddingBottom: 28,
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: "#1e293b",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    color: "#94a3b8",
    fontSize: 14,
  },
  button: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  startButton: {
    backgroundColor: "#2563eb",
  },
  stopButton: {
    backgroundColor: "#dc2626",
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "600",
  },
});
