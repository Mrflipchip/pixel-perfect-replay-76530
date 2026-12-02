import { useRef, type ChangeEvent } from "react";
import { Plus } from "lucide-react";
import { FILE_GROUPS, fileGroupFor, fileSize, isPosterImage, whereFor, type EventFile } from "@/lib/event-home";

type Notify = (t: string, undo?: () => void) => void;

/** One card for the event's files, grouped by what each is for. Each file says where it will turn up. A poster picture sets the event colour through `onPoster`. */
export function FilesCard({ files, setFiles, openFile, onDone, onPoster }: { files: EventFile[]; setFiles: (fn: (f: EventFile[]) => EventFile[]) => void; openFile: (f: EventFile) => void; onDone: Notify; onPoster?: ((file: File) => void) | undefined }) {
  const input = useRef<HTMLInputElement>(null);
  const add = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = [...(e.target.files ?? [])];
    e.target.value = "";
    if (!picked.length) return;
    const added: EventFile[] = picked.map((f, i) => {
      const group = fileGroupFor(f.name);
      return { id: `u${Date.now()}-${i}`, name: f.name, group, size: fileSize(f.size), where: whereFor(group), url: URL.createObjectURL(f) };
    });
    setFiles((all) => [...added, ...all]);
    const ids = added.map((a) => a.id);
    onDone(added.length === 1 ? `${added[0]!.name} added to ${added[0]!.group}` : `${added.length} files added`, () => setFiles((all) => all.filter((f) => !ids.includes(f.id))));
    const poster = picked.find((f) => isPosterImage(f.name, f.type));
    if (poster) onPoster?.(poster);
  };
  const groups = FILE_GROUPS.map((g) => ({ g, items: files.filter((f) => f.group === g) })).filter((x) => x.items.length);
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Files</h2>
        <button onClick={() => input.current?.click()} className="inline-flex h-8 items-center gap-1.5 rounded-md rim-pale px-3 text-[13px] font-medium"><Plus className="size-3.5" />Add a file</button>
        <input ref={input} type="file" multiple hidden onChange={add} accept=".pdf,.doc,.docx,.ppt,.pptx,.key,.png,.jpg,.jpeg,.txt,.md" />
      </div>
      <div className="surface flex flex-col gap-4 rounded-lg p-3.5">
        {groups.length === 0 && <p className="text-[13px] text-muted-foreground">Add your agenda, newsletters, booklets, sponsor deck or poster, and each one turns up where you need it.</p>}
        {groups.map(({ g, items }) => (
          <div key={g}>
            <p className="mb-1 text-[12px] font-medium text-muted-foreground">{g}</p>
            <ul>
              {items.map((f) => (
                <li key={f.id}>
                  <button onClick={() => openFile(f)} className="flex w-full items-center gap-3 rounded-md px-1.5 py-1.5 text-left hover:bg-muted">
                    <span className="w-10 shrink-0 rounded border px-1 py-0.5 text-center text-[10px] font-medium uppercase text-muted-foreground">{f.name.split(".").pop()?.slice(0, 4)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px]">{f.name}</span>
                      <span className="block truncate text-[12px] text-muted-foreground">{f.where}</span>
                    </span>
                    <span className="shrink-0 text-[12px] text-muted-foreground">{f.size}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
