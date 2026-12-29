import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShareRoomButton } from "./ShareRoomButton.js";

function stubClipboard(writeText: (text: string) => Promise<void>) {
  const spy = vi.fn(writeText);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: spy },
  });
  return spy;
}

describe("ShareRoomButton", () => {
  afterEach(() => vi.restoreAllMocks());

  it("copies the room link and shows its QR code, the room code and the status", async () => {
    const user = userEvent.setup();
    render(<ShareRoomButton code="1234" />);
    const writeText = stubClipboard(() => Promise.resolve());
    await user.click(screen.getByRole("button", { name: "Share" }));
    const url = `${window.location.origin}/room/1234`;
    expect(writeText).toHaveBeenCalledWith(url);
    const dialog = screen.getByRole("dialog", { name: "Share room" });
    const qr = screen.getByRole("img", { name: "QR code of the room link" });
    expect(dialog).toContainElement(qr);
    expect(dialog).toHaveTextContent("#1234");
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Link copied to clipboard",
    );
  });

  it("a failing clipboard still shows the QR code, without the status", async () => {
    const user = userEvent.setup();
    render(<ShareRoomButton code="1234" />);
    stubClipboard(() => Promise.reject(new Error("denied")));
    await user.click(screen.getByRole("button", { name: "Share" }));
    expect(
      screen.getByRole("img", { name: "QR code of the room link" }),
    ).toBeVisible();
    expect(screen.getByRole("dialog")).toHaveTextContent("#1234");
    await Promise.resolve();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("Close closes the dialog", async () => {
    const user = userEvent.setup();
    render(<ShareRoomButton code="1234" />);
    stubClipboard(() => Promise.resolve());
    await user.click(screen.getByRole("button", { name: "Share" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
