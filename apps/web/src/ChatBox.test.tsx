import { describe, expect, it } from "vitest";
import { renderToString } from "preact-render-to-string";
import { ChatBox } from "./ChatBox.tsx";

describe("ChatBox", () => {
  const noop = () => {};
  it("shows the hint that allergies are set elsewhere, the examples and a labelled input", () => {
    const html = renderToString(<ChatBox lang="th" lines={[]} onSend={noop} />);
    expect(html).toContain("เรื่องแพ้อาหารให้ตั้งในช่องแพ้อาหารด้านบน");
    expect(html).toContain("ไม่เอาหมู");
    expect(html).toContain('maxlength="300"');
    expect(html).toContain("<label");
    expect(html).toContain('role="log"');
  });
  it("renders both speakers and flags a message that an AI helped read", () => {
    const html = renderToString(
      <ChatBox lang="en" lines={[{ from: "me", text: "no pork" }, { from: "bot", text: "Got it", ai: true }]} onSend={noop} />,
    );
    expect(html).toContain("You: ");
    expect(html).toContain("no pork");
    expect(html).toContain("Got it");
    expect(html).toContain("sent to an AI");
  });
  it("does not flag a message that was read on the device", () => {
    expect(renderToString(<ChatBox lang="en" lines={[{ from: "bot", text: "Got it" }]} onSend={noop} />)).not.toContain("sent to an AI");
  });
  it("disables sending and shows a busy line while waiting", () => {
    const html = renderToString(<ChatBox lang="en" lines={[]} busy onSend={noop} />);
    expect(html).toContain("Thinking...");
    expect(html).toContain("disabled");
  });
});
