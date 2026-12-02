import icon from "@/assets/mangooo-icon.png";
import { cn } from "@/lib/utils";

const SIZES = { sm: { img: "size-5", word: "text-[15px]" }, md: { img: "size-6", word: "text-[18px]" }, lg: { img: "size-9", word: "text-[26px]" } } as const;

/**
 * The Mangooo mark: the crayon mango beside the lowercase name, as the brand kit lays out its lockup.
 * The fruit sits next to the word, never inside it. `wordClassName` can hide the word on narrow screens, leaving the mango.
 */
export function Wordmark({ size = "md", className, wordClassName }: { size?: keyof typeof SIZES; className?: string; wordClassName?: string }) {
  const s = SIZES[size];
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <img src={icon} alt="" width={96} height={96} className={cn("shrink-0 rounded-[24%] shadow-[0_0_0_1px_rgb(42_14_5/0.08),0_1px_2px_rgb(42_14_5/0.12)]", s.img)} />
      <span aria-hidden className={cn("wordmark leading-none", s.word, wordClassName)}>mangooo</span>
      <span className="sr-only">Mangooo</span>
    </span>
  );
}
