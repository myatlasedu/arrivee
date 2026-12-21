"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { HugeiconsIcon } from "@hugeicons/react";
import { Camera01Icon } from "@hugeicons/core-free-icons";
import { findByCode } from "@/api/gate.api";
import { PageTitle } from "@/components/admissions/ui";
import { Labelled } from "@/components/setup/canvas";
import { control } from "@/components/setup/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useDeskArea, useDeskPath, useGateAction } from "@/services/gate.service";
import { useSetup } from "@/store/setup.store";

/*
 * Scan a pass, after myaisee's Scan QR: point the camera at a visit pass, or type its code. Someone expected is checked
 * in there and then; anyone else's pass opens, so the guard sees why (waiting for approval, already left).
 */
export function ScanPass() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const found = useRef(false);
  const act = useGateAction();
  const area = useDeskArea();
  const root = useDeskPath();
  const notify = useSetup((s) => s.notify);
  const [cameraError, setCameraError] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  // A pass that didn't work stays in front of the camera: wait before reading it again
  const retry = () => {
    setBusy(false);
    setTimeout(() => (found.current = false), 2500);
  };

  const open = async (text: string) => {
    const pass = text.trim().toUpperCase();
    if (!pass || found.current) return;
    found.current = true;
    setBusy(true);
    setProblem(undefined);
    try {
      const visit = await findByCode(area, pass);
      if (!visit) {
        setProblem(`No visit has the pass code ${pass}. Check the code, or add them as a visitor.`);
        return retry();
      }
      if (visit.status === "expected") {
        await act.mutateAsync({ id: visit.id, action: "check_in" });
        notify(`${visit.name} checked in`);
      }
      router.push(`${root}/visitors/${visit.id}`);
    } catch (e) {
      setProblem((e as Error).message);
      retry();
    }
  };

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const tick = () => {
      const el = video.current;
      if (stopped || !el) return;
      if (el.readyState === el.HAVE_ENOUGH_DATA && !found.current) {
        canvas.width = el.videoWidth;
        canvas.height = el.videoHeight;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (context) {
          context.drawImage(el, 0, 0);
          const hit = jsQR(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
          if (hit?.data) void open(hit.data);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    // No camera on a page that isn't https, or when access is refused: typing the code still works
    Promise.resolve()
      .then(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }))
      .then((s) => {
        stream = s;
        if (stopped || !video.current) return s.getTracks().forEach((t) => t.stop());
        video.current.srcObject = s;
        void video.current.play();
        tick();
      })
      .catch(() => setCameraError("The camera isn't available here. Allow camera access (the page must be on https), or type the code below."));
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // open reads refs and stable hooks only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <PageTitle title="Scan a pass" sub="Hold the visitor's pass up to the camera. Someone expected is checked in at once." />
      <Card className="gap-0 overflow-hidden p-0">
        <div className="relative aspect-square bg-foreground">
          <video ref={video} muted playsInline className={cn("size-full object-cover", cameraError && "hidden")} />
          {cameraError ? (
            <div className="absolute inset-0 grid place-items-center p-8 text-center text-small text-background">
              <span className="flex flex-col items-center gap-3"><HugeiconsIcon icon={Camera01Icon} className="size-8" aria-hidden />{cameraError}</span>
            </div>
          ) : (
            <span aria-hidden className="absolute inset-12 rounded-4xl border-2 border-background/80" />
          )}
          {!cameraError && !busy && (
            <span className="absolute inset-x-0 bottom-3 text-center text-caption text-background/70">Align the QR code inside the frame</span>
          )}
          {busy && <span className="absolute inset-x-0 bottom-0 bg-foreground/70 py-2 text-center text-small text-background">Checking the pass…</span>}
        </div>
      </Card>
      <Card className="p-6">
        <form onSubmit={(e) => { e.preventDefault(); found.current = false; void open(code); }} className="flex flex-col gap-4">
          <Labelled id="s-code" label="Or type the pass code" error={problem}>
            <input id="s-code" value={code} maxLength={6} autoComplete="off" placeholder="e.g. 7ENNRB" aria-invalid={!!problem}
              className={cn(control, "font-mono tracking-widest uppercase")} onChange={(e) => { setCode(e.target.value); setProblem(undefined); }} />
          </Labelled>
          <Button type="submit" size="lg" disabled={!code.trim() || busy}>{busy ? "Checking…" : "Find the pass"}</Button>
        </form>
      </Card>
    </div>
  );
}
