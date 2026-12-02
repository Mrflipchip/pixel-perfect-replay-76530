import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import jsQR from "jsqr";
import { Camera, ScanLine, Search, Undo2 } from "lucide-react";
import { PageBanner } from "@/components/PageBanner";
import { Button } from "@/components/ui/button";
import { checkInByGuestId, checkInByPass, getDoorEvent, undoCheckIn } from "@/lib/checkin.functions";
import { INVALID_SCANNER, isRepeatScan, localTime, resultMessage, searchName, type CheckInResult } from "@/lib/checkin";

export const doorQuery = (key: string) => queryOptions({ queryKey: ["door-event", key], queryFn: () => getDoorEvent({ data: { key } }), refetchInterval: 10000 });

function CameraReader({ onScan }: { onScan: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const callback = useRef(onScan);
  const frame = useRef<number | null>(null);
  const alive = useRef(true);
  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { callback.current = onScan; }, [onScan]);
  const stop = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach(t => t.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  };
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; stop(); };
  }, []);
  async function start() {
    setError(""); setStarting(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unavailable");
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      if (!alive.current) { media.getTracks().forEach(t => t.stop()); return; }
      stream.current = media;
      const v = video.current;
      if (!v) { stop(); return; }
      v.srcObject = media;
      await v.play();
      if (!alive.current) { stop(); return; }
      setActive(true);
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      let lastFrame = 0;
      const tick = (now: number) => {
        if (!alive.current || !stream.current) return;
        if (context && v.readyState >= 2 && v.videoWidth && now - lastFrame > 150) {
          lastFrame = now;
          canvas.width = Math.min(v.videoWidth, 640);
          canvas.height = Math.round(v.videoHeight * canvas.width / v.videoWidth);
          context.drawImage(v, 0, 0, canvas.width, canvas.height);
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: "attemptBoth" });
          if (code) callback.current(code.data);
        }
        frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    } catch (e) {
      stop(); setActive(false);
      setError(e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "PermissionDeniedError")
        ? "Camera access was denied. Allow it in your browser settings, or find guests by name below."
        : "The camera isn't available. Find guests by name below.");
    } finally { if (alive.current) setStarting(false); }
  }
  return <section className="space-y-3" aria-label="Pass camera">
    <div className="relative aspect-square overflow-hidden rounded-xl bg-background surface">
      <video ref={video} muted playsInline autoPlay className="h-full w-full object-cover" aria-label="Camera view" />
      {!active && <div className="absolute inset-0 flex flex-col items-center justify-center gap-4"><Camera className="h-12 w-12 text-muted-foreground" /><Button className="rim" onClick={() => void start()} disabled={starting}><Camera />{starting ? "Starting camera…" : "Start camera"}</Button></div>}
      {active && <div className="pointer-events-none absolute inset-[15%] rounded-lg border-2 border-white/90 shadow-[0_0_0_9999px_rgb(0_0_0/0.25)]" />}
    </div>
    {active && <Button className="rim-pale" onClick={() => { stop(); setActive(false); }}>Stop camera</Button>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </section>;
}

export function DoorScanner({ doorKey }: { doorKey: string }) {
  const { data } = useSuspenseQuery(doorQuery(doorKey));
  const queries = useQueryClient();
  const scanFn = useServerFn(checkInByPass);
  const manualFn = useServerFn(checkInByGuestId);
  const undoFn = useServerFn(undoCheckIn);
  const [search, setSearch] = useState("");
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const lastScan = useRef<{ text: string; at: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const refresh = () => queries.invalidateQueries({ queryKey: ["door-event", doorKey] });
  async function run(action: () => Promise<CheckInResult>) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try {
      const next = await action(); setResult(next);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setResult(null), 3000);
      if (next.status === "ok") navigator.vibrate?.(100);
      await refresh();
    } catch { setError("Could not check in. Try again."); }
    finally { pending.current = false; setBusy(false); }
  }
  function onScan(text: string) {
    const now = Date.now();
    const repeat = isRepeatScan(text, lastScan.current, now);
    if (lastScan.current?.text === text) lastScan.current.at = now;
    if (pending.current || repeat) return;
    lastScan.current = { text, at: now };
    void run(() => scanFn({ data: { key: doorKey, text } }));
  }
  async function undo(id: string) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try {
      const response = await undoFn({ data: { key: doorKey, guestId: id } });
      if (response.status !== "ok") throw new Error("undo");
      setResult(null); await refresh();
    } catch { setError("Could not undo check in. Try again."); }
    finally { pending.current = false; setBusy(false); }
  }
  if (!data.found && data.externalEntry) return <main className="quiet min-h-dvh bg-card p-6 text-foreground"><div className="mx-auto max-w-lg"><h1 className="text-xl font-semibold">Door check in</h1><p className="mt-4">{data.message}</p></div></main>;
  if (!data.found || result?.status === "not_found") return <main className="quiet min-h-dvh bg-card p-6 text-foreground"><div className="mx-auto max-w-lg"><h1 className="text-xl font-semibold">Door check in</h1><p className="mt-4">{INVALID_SCANNER}</p></div></main>;
  const visible = data.guests.filter(g => searchName(g.name, search));
  const resultTone = result?.status === "ok" ? "bg-muted text-foreground" : result?.status === "already" ? "bg-muted text-muted-foreground" : "bg-background text-destructive surface";
  return <main className="quiet min-h-dvh bg-card text-foreground"><div className="mx-auto w-full max-w-lg space-y-6 px-5 py-6">
    <PageBanner back={{ href: "/dashboard", label: "Back to your event" }} eyebrow={<><ScanLine className="size-3.5" />Door check in</>} title={data.event.name} detail={[data.event.event_date ? new Date(data.event.event_date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "", data.event.venue].filter(Boolean).join(" · ")}>
      <p className="mt-4 text-3xl font-semibold tabular-nums tracking-[-0.03em]" aria-live="polite">{data.arrived} of {data.total} arrived</p>
    </PageBanner>
    <CameraReader onScan={onScan} />
    <div className="min-h-32" aria-live="polite">
      {result && <section className={`rounded-lg p-5 ${resultTone}`}><h2 className="text-xl font-semibold">{resultMessage(result)}</h2>{"name" in result && <p className="mt-1 text-lg">{result.name}</p>}{result.status === "unknown" && <p className="mt-2 text-sm">Find them by name below if they're on it under another name</p>}{result.status === "ok" && <Button size="sm" className="rim-pale mt-3" disabled={busy} onClick={() => void undo(result.id)}><Undo2 />Undo</Button>}</section>}
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
    <section aria-label="Guest list"><h2 className="mb-3 text-lg font-semibold">Find a guest</h2><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><input value={search} onChange={e => setSearch(e.target.value)} aria-label="Search guests by name" placeholder="Search by name" className="h-10 w-full rounded-lg bg-background surface pl-10 pr-3 text-base" /></div>
      <ul className="mt-3 divide-y rounded-xl bg-background px-4 surface">{visible.map(g => <li key={g.id} className="flex items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="break-words font-medium">{g.name}</p><p className="text-xs text-muted-foreground">{g.email}</p>{g.checked_in && <p className="mt-1 text-sm text-foreground">Arrived{g.checked_in_at ? ` ${localTime(g.checked_in_at)}` : ""}</p>}</div>{g.checked_in ? <Button variant="ghost" size="sm" disabled={busy} onClick={() => void undo(g.id)}><Undo2 />Undo</Button> : <Button className="rim" size="sm" disabled={busy} onClick={() => void run(() => manualFn({ data: { key: doorKey, guestId: g.id } }))}>Check in</Button>}</li>)}</ul>
      {!visible.length && <p className="py-6 text-center text-muted-foreground">No guests found</p>}
    </section>
  </div></main>;
}