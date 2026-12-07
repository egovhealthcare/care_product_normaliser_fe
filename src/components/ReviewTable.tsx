import { useEffect, useState } from "react";

import { usePlugTranslation } from "@/i18n";
import { isTickable, type ReviewRow } from "@/lib/review";

import DiffText from "./DiffText";

const STATUS_TONE: Record<ReviewRow["status"], string> = {
  changed: "bg-green-50 text-green-800",
  no_change: "bg-gray-100 text-gray-700",
  too_long: "bg-red-50 text-red-800",
  empty: "bg-red-50 text-red-800",
};

function SuggestionInput({
  row,
  disabled,
  onCommit,
}: {
  row: ReviewRow;
  disabled: boolean;
  onCommit: (value: string) => void;
}) {
  const { t } = usePlugTranslation();
  const [draft, setDraft] = useState(row.suggestedName);
  useEffect(() => setDraft(row.suggestedName), [row.suggestedName]);

  const commit = () => {
    if (draft !== row.suggestedName) onCommit(draft);
  };

  return (
    <input
      type="text"
      value={draft}
      disabled={disabled}
      aria-label={t("table.edit_label", { name: row.originalName })}
      aria-invalid={row.status === "empty" || row.status === "too_long"}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") setDraft(row.suggestedName);
      }}
      className="w-full min-w-48 rounded-md border border-gray-300 px-2 py-1 text-sm text-gray-900 focus:border-green-600 focus:ring-1 focus:ring-green-600 focus:outline-none disabled:bg-gray-50"
    />
  );
}

interface Props {
  rows: ReviewRow[];
  disabled: boolean;
  onToggle: (slug: string, ticked: boolean) => void;
  onEdit: (slug: string, value: string) => void;
}

export default function ReviewTable({ rows, disabled, onToggle, onEdit }: Props) {
  const { t } = usePlugTranslation();

  if (rows.length === 0) {
    return (
      <p className="rounded-md bg-gray-50 p-4 text-center text-sm text-gray-500">
        {t("table.empty")}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="min-w-full divide-y divide-gray-200 text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold tracking-wide text-gray-600 uppercase">
          <tr>
            <th scope="col" className="w-10 px-3 py-2">
              <span className="sr-only">{t("table.apply")}</span>
            </th>
            <th scope="col" className="px-3 py-2">{t("table.current_name")}</th>
            <th scope="col" className="px-3 py-2">{t("table.suggested_name")}</th>
            <th scope="col" className="px-3 py-2">{t("table.changes")}</th>
            <th scope="col" className="px-3 py-2">{t("table.product_type")}</th>
            <th scope="col" className="px-3 py-2">{t("table.status")}</th>
            <th scope="col" className="px-3 py-2">{t("table.flags")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {rows.map((row) => (
            <tr key={row.slug} className={row.ticked ? "bg-green-50/40" : undefined}>
              <td className="px-3 py-2 align-top">
                <input
                  type="checkbox"
                  checked={row.ticked}
                  disabled={disabled || !isTickable(row)}
                  onChange={(e) => onToggle(row.slug, e.target.checked)}
                  aria-label={t("table.tick_label", { name: row.originalName })}
                  className="mt-1 size-4 rounded border-gray-300 accent-green-700"
                />
              </td>
              <td className="px-3 py-2 align-top break-words text-gray-700">{row.originalName}</td>
              <td className="px-3 py-2 align-top">
                <SuggestionInput
                  row={row}
                  disabled={disabled}
                  onCommit={(value) => onEdit(row.slug, value)}
                />
              </td>
              <td className="px-3 py-2 align-top text-gray-900">
                {row.status === "changed" ? (
                  <DiffText before={row.originalName} after={row.suggestedName.trim()} />
                ) : (
                  <span className="text-gray-400">—</span>
                )}
              </td>
              <td className="px-3 py-2 align-top whitespace-nowrap text-gray-600">
                {t(`product_type.${row.productType}`, { defaultValue: row.productType })}
              </td>
              <td className="px-3 py-2 align-top whitespace-nowrap">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[row.status]}`}>
                  {t(`status.${row.status}`)}
                </span>
              </td>
              <td className="px-3 py-2 align-top whitespace-nowrap">
                <div className="flex flex-col items-start gap-1">
                  {row.duplicate && (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                      {t("flag.possible_duplicate")}
                    </span>
                  )}
                  {row.trailingZeros.length > 0 && (
                    <span
                      className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800"
                      title={t("flag.trailing_zero_hint")}
                    >
                      {t("flag.trailing_zero", { values: row.trailingZeros.join(", ") })}
                    </span>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
