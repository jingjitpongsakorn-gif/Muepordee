import { useState } from "preact/hooks";
import { CHAT_MAX_MESSAGE_CHARS } from "@muepordee/schema";
import { COPY, type Lang } from "./copy.ts";

export interface ChatLine {
  from: "me" | "bot";
  text: string;
  /** True when the server's AI helped read this message. Shown so people know it left the device. */
  ai?: boolean;
}

interface Props {
  lang: Lang;
  lines: readonly ChatLine[];
  busy?: boolean;
  onSend: (message: string) => void;
}

/** A small chat to change the plan by typing. Allergies are not handled here on purpose. */
export function ChatBox({ lang, lines, busy = false, onSend }: Props) {
  const t = COPY[lang];
  const [text, setText] = useState("");
  const send = (message: string) => {
    const clean = message.trim();
    if (clean === "" || busy) return;
    onSend(clean);
    setText("");
  };
  return (
    <section class="chat" aria-labelledby="chat-title">
      <h2 id="chat-title">{t.chatTitle}</h2>
      <p class="note">{t.chatHint}</p>
      <div class="chat-log" role="log" aria-live="polite">
        {lines.map((l, i) => (
          <p key={i} class={l.from === "me" ? "bubble me" : "bubble bot"}>
            <strong class="sr">{l.from === "me" ? t.chatYou : t.chatBot}: </strong>
            {l.text}
            {l.ai && <small> ({t.chatAiNote})</small>}
          </p>
        ))}
        {busy && <p class="bubble bot">{t.chatBusy}</p>}
      </div>
      <p class="note">{t.chatExamples}</p>
      <div class="picks">
        {[t.chatExample1, t.chatExample2, t.chatExample3].map((ex) => (
          <button key={ex} class="pick" type="button" disabled={busy} onClick={() => send(ex)}>
            {ex}
          </button>
        ))}
      </div>
      <form
        class="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <label class="field">
          <span>{t.chatLabel}</span>
          <input
            value={text}
            maxLength={CHAT_MAX_MESSAGE_CHARS}
            placeholder={t.chatPlaceholder}
            autoComplete="off"
            onInput={(e) => setText((e.target as HTMLInputElement).value)}
          />
        </label>
        <button class="btn" type="submit" disabled={busy || text.trim() === ""}>
          {t.chatSend}
        </button>
      </form>
    </section>
  );
}
