# Therapist — Voice Chat App

A simple iOS app for casual voice conversations with an LLM therapist persona.

**Expo** handles speech-to-text and text-to-speech on device. **Express + AI SDK** talks to OpenAI on your machine.

## How it works

1. Tap **Start talking** — the app listens via the device microphone.
2. Speak naturally. When you **pause for ~3 seconds**, speech is transcribed and sent to the server.
3. The LLM replies; the app **speaks the response** aloud.
4. Listening resumes automatically until you tap **End session**.

## Project structure

```
therapist/
├── mobile/     # Expo React Native app
└── server/     # Express + AI SDK backend
```

## Prerequisites

- Node.js 18+
- OpenAI API key
- **For iOS on a physical device:** a Mac (for local builds) or an [Expo](https://expo.dev) account (for EAS cloud builds)
- iPhone and computer on the **same Wi‑Fi network**

> Speech recognition uses native modules, so you need a **development build** — Expo Go alone won't work.

## 1. Start the server

```bash
cd server
cp .env.example .env
# Add your OPENAI_API_KEY to .env

npm run dev
```

The server listens on `http://0.0.0.0:3001`.

## 2. Configure the mobile app

```bash
cd mobile
cp .env.example .env
```

Set `EXPO_PUBLIC_API_URL` to your computer's local IP:

```
EXPO_PUBLIC_API_URL=http://192.168.1.42:3001
```

Find your IP:

- **Windows:** `ipconfig` → IPv4 Address
- **Mac:** System Settings → Network, or `ipconfig getifaddr en0`

## 3. Build & install on iOS

### Option A — EAS Build (recommended, no Mac required)

```bash
cd mobile
npm install -g eas-cli
eas login
eas build --profile development --platform ios
```

When the build finishes, scan the QR code on your iPhone to install the development build.

### Option B — Local build (requires Mac + Xcode)

```bash
cd mobile
npx expo run:ios --device
```

## 4. Run the app

After installing the dev build on your phone:

```bash
cd mobile
npx expo start --dev-client
```

Scan the QR code with your iPhone camera to open the dev client.

## Tech stack

| Layer | Package |
|-------|---------|
| Speech-to-text | `expo-speech-recognition` |
| Text-to-speech | `expo-speech` |
| Native dev build | `expo-dev-client` |
| LLM | `ai` + `@ai-sdk/openai` |
| Server | Express |

## Troubleshooting

- **"Network request failed"** — Check `EXPO_PUBLIC_API_URL` uses your computer's LAN IP, not `localhost`. Ensure the server is running and your firewall allows port 3001.
- **No speech recognition** — Confirm you granted microphone and speech recognition permissions in iOS Settings.
- **Rebuild after native changes** — If you change `app.json` plugins, run a new EAS build or `npx expo run:ios`.
