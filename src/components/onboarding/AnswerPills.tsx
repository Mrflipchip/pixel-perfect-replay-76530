import { Pencil } from "lucide-react";
import { motion } from "framer-motion";
import { STEP_LABEL, STEP_ORDER, pillValue, type Facts } from "@/lib/onboarding.logic";
import { cn } from "@/lib/utils";

type Props = { facts: Facts; newest: string | null; highlight: boolean; editing: string | null; onEdit: (id: string) => void };

export function AnswerPills({ facts, newest, highlight, editing, onEdit }: Props) {
  const items = STEP_ORDER.map((id) => ({ id, v: pillValue(id, facts) })).filter((x) => x.v);
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map(({ id, v }) => (
        <motion.button
          layout
          key={id}
          type="button"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          onClick={() => onEdit(id)}
          aria-label={`Change ${STEP_LABEL[id]}`}
          className={cn(
            "answer-pill inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1 text-xs transition-colors duration-700",
            id === newest || highlight || id === editing ? "border-accent-glow/80" : "border-muted-foreground/25",
            highlight && "bg-accent-glow/10",
          )}
        >
          <span className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{STEP_LABEL[id]}</span>
          <span className={cn("max-w-[180px] truncate", id === "name" && "italic")}>{v}</span>
          <Pencil className="h-3 w-3 shrink-0 text-muted-foreground" />
        </motion.button>
      ))}
    </div>
  );
}
