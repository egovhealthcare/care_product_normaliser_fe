import { useMemo } from "react";

import { usePlugTranslation } from "@/i18n";
import { diffNames } from "@/lib/diff";

// Whitespace-only changes would be invisible, so show each space as ␣.
const visible = (text: string) => (text.trim() === "" ? text.replace(/ /g, "\u2423") : text);

/** Old → new name with removed text struck through and added text highlighted. */
export default function DiffText({ before, after }: { before: string; after: string }) {
  const { t } = usePlugTranslation();
  const parts = useMemo(() => diffNames(before, after), [before, after]);

  return (
    <span className="break-words whitespace-pre-wrap">
      {parts.map((p, i) => {
        if (p.type === "removed") {
          return (
            <del key={i} className="rounded-sm bg-red-100 text-red-800 line-through decoration-red-700">
              <span className="sr-only">{t("diff.removed")} </span>
              {visible(p.text)}
            </del>
          );
        }
        if (p.type === "added") {
          return (
            <ins key={i} className="rounded-sm bg-green-100 text-green-900 no-underline">
              <span className="sr-only">{t("diff.added")} </span>
              {visible(p.text)}
            </ins>
          );
        }
        return <span key={i}>{p.text}</span>;
      })}
    </span>
  );
}
