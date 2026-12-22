/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the chat Worker. Leave empty to read chat messages on the device only. */
  readonly VITE_CHAT_API_URL?: string;
}
