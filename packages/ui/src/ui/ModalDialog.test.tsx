import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ModalDialog } from "./ModalDialog.js";

function renderDialog(onClose = vi.fn()) {
  render(
    <ModalDialog
      title="Rules"
      onClose={onClose}
      footer={<button type="button">Close</button>}
    >
      <p>content</p>
    </ModalDialog>,
  );
  return onClose;
}

describe("ModalDialog", () => {
  it("renders in a portal on document.body, outside its (possibly hidden) parent", () => {
    const { container } = render(
      <div hidden>
        <ModalDialog title="Rules" onClose={vi.fn()} footer={null}>
          <p>content</p>
        </ModalDialog>
      </div>,
    );
    const backdrop = screen.getByRole("dialog").parentElement!;
    expect(container).not.toContainElement(backdrop);
    expect(backdrop.parentElement).toBe(document.body);
  });

  it("closes on a click on the backdrop", async () => {
    const onClose = renderDialog();
    await userEvent.click(screen.getByRole("dialog").parentElement!);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("stays open on a click inside the dialog", async () => {
    const onClose = renderDialog();
    await userEvent.click(screen.getByText("content"));
    expect(onClose).not.toHaveBeenCalled();
  });
});
