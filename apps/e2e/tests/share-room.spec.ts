import { expect, test } from "../fixtures/players.js";

test("Share copies the room link and shows its QR code with the room code", async ({
  newPage,
}) => {
  const ada = await newPage();
  await ada.context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const code = await ada.join.createRoom("Ada");

  await ada.room.bar().getByRole("button", { name: "Share" }).click();
  const dialog = ada.page.getByRole("dialog", { name: "Share room" });
  await expect(
    dialog.getByRole("img", { name: "QR code of the room link" }),
  ).toBeVisible();
  await expect(dialog).toContainText(`#${code}`);
  await expect(dialog.getByRole("status")).toHaveText(
    "Link copied to clipboard",
  );
  const copied = await ada.page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(new URL(`/room/${code}`, ada.page.url()).href);

  await ada.page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("the Share dialog stays open when play starts and the room bar collapses", async ({
  table,
}) => {
  const t = await table(2);
  const bob = t.players[1]!;
  await bob.room.bar().getByRole("button", { name: "Share" }).click();
  const dialog = bob.page.getByRole("dialog", { name: "Share room" });
  await expect(dialog).toBeVisible();

  await t.start();
  await expect(bob.room.toggle()).toHaveAttribute("aria-expanded", "false");
  await expect(dialog).toBeVisible();

  await bob.page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
