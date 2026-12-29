import { useState } from "react";
import { createPortal } from "react-dom";
import { QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  Alert,
  ModalDialog,
  secondaryButtonClass,
  useT,
} from "@party-games/ui";
import { roomPath } from "../../shared/lib/router/index.js";
import { roomMessages } from "./i18n.js";

/**
 * "Share": copies `<origin>/room/<code>` (the shell redirects it to the game when one is selected)
 * and opens a dialog with the link's QR code and the room code. The QR is always dark on white
 * (both themes), so phone scanners read it. The dialog is portalled to `document.body`, so it stays
 * open when the room bar collapses (play starts) and hides its panel.
 */
export function ShareRoomButton({ code }: { code: string }) {
  const t = useT(roomMessages);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}${roomPath(code)}`;

  async function share() {
    setOpen(true);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function close() {
    setOpen(false);
    setCopied(false);
  }

  return (
    <>
      <button
        type="button"
        className={secondaryButtonClass}
        onClick={() => void share()}
      >
        <QrCode aria-hidden="true" className="size-4" />
        {t("share")}
      </button>
      {open
        ? createPortal(
            <ModalDialog
              title={t("share_room")}
              onClose={close}
              footer={
                <button
                  type="button"
                  className={secondaryButtonClass}
                  onClick={close}
                >
                  {t("close")}
                </button>
              }
            >
              <div className="flex flex-col items-center gap-3">
                <QRCodeSVG
                  value={url}
                  size={288}
                  marginSize={3}
                  bgColor="#ffffff"
                  fgColor="#000000"
                  role="img"
                  aria-label={t("qr_label")}
                  className="h-auto w-full max-w-72 rounded"
                />
                <p className="m-0 font-mono text-3xl font-bold tracking-wider">
                  #{code}
                </p>
                {copied ? (
                  <Alert tone="success">{t("link_copied")}</Alert>
                ) : null}
              </div>
            </ModalDialog>,
            document.body,
          )
        : null}
    </>
  );
}
