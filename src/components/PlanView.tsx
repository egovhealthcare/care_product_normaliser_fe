import { useState } from "react";

import { usePlugTranslation } from "@/i18n";
import type { PlanItem } from "@/lib/plan";

import DiffText from "./DiffText";

const PAGE_STEP = 200;

interface Props {
  plan: PlanItem[];
  facilityName: string;
  onBack: () => void;
  onDownload: () => void;
  onApply: () => void;
}

export default function PlanView({ plan, facilityName, onBack, onDownload, onApply }: Props) {
  const { t } = usePlugTranslation();
  const [visible, setVisible] = useState(PAGE_STEP);
  const added = plan.filter((p) => p.alternateName === "added").length;
  const dropped = plan.filter((p) => p.alternateName === "dropped").length;
  const trailing = plan.filter((p) => p.trailingZeros.length > 0).length;

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4" aria-labelledby="pn-plan-title">
      <div>
        <h2 id="pn-plan-title" className="text-lg font-semibold text-gray-900">
          {t("plan.title")}
        </h2>
        <p className="mt-1 text-sm text-gray-700">{t("plan.intro", { facility: facilityName })}</p>
      </div>

      <p className="rounded-md bg-gray-50 px-3 py-2 font-mono text-sm text-gray-900">
        {t("plan.summary", { rename: plan.length, alternate: added, delete: 0 })}
      </p>

      <ul className="list-disc space-y-1 pl-5 text-sm text-gray-600">
        <li>{t("plan.note_fields")}</li>
        <li>{t("plan.note_fresh")}</li>
        {dropped > 0 && <li className="text-amber-800">{t("plan.note_dropped", { count: dropped })}</li>}
        {trailing > 0 && (
          <li className="text-amber-800">{t("plan.note_trailing_zero", { count: trailing })}</li>
        )}
      </ul>

      <ol className="divide-y divide-gray-100 rounded-lg border border-gray-200 font-mono text-sm">
        {plan.slice(0, visible).map((p) => (
          <li key={p.slug} className="flex flex-col gap-1 px-3 py-2">
            <div className="flex gap-2">
              <span className="font-semibold text-amber-700" aria-hidden="true">~</span>
              <span className="text-gray-900">
                <DiffText before={p.oldName} after={p.newName} />
              </span>
            </div>
            <div className="pl-5 text-xs text-gray-600">
              {t("plan.name_line", { old: p.oldName, new: p.newName })}
            </div>
            <div className="pl-5 text-xs">
              {p.alternateName === "added" && (
                <span className="text-green-800">{t("plan.alt_added", { name: p.oldName })}</span>
              )}
              {p.alternateName === "already_present" && (
                <span className="text-gray-600">{t("plan.alt_present")}</span>
              )}
              {p.alternateName === "dropped" && (
                <span className="text-amber-800">{t("plan.alt_dropped")}</span>
              )}
            </div>
            {p.trailingZeros.length > 0 && (
              <div className="pl-5 text-xs text-amber-800">
                {t("plan.trailing_zero_line", { values: p.trailingZeros.join(", ") })}
              </div>
            )}
          </li>
        ))}
      </ol>
      {plan.length > visible && (
        <button
          type="button"
          onClick={() => setVisible((v) => v + PAGE_STEP)}
          className="self-center rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          {t("table.show_more", { shown: visible, total: plan.length })}
        </button>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onBack}
          className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          {t("plan.back")}
        </button>
        <button
          type="button"
          onClick={onDownload}
          className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          {t("plan.download_csv")}
        </button>
        <button
          type="button"
          onClick={onApply}
          disabled={plan.length === 0}
          className="rounded-md bg-green-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t("plan.apply", { count: plan.length })}
        </button>
      </div>
    </section>
  );
}
