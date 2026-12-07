import { usePlugTranslation } from "@/i18n";

interface Props {
  done: number;
  total: number;
  cancelling: boolean;
  onCancel: () => void;
}

export default function ApplyProgress({ done, total, cancelling, onCancel }: Props) {
  const { t } = usePlugTranslation();
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-medium text-gray-900" aria-live="polite">
          {cancelling ? t("apply.cancelling") : t("apply.progress", { done, total })}
        </p>
        <button
          type="button"
          onClick={onCancel}
          disabled={cancelling}
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          {t("apply.cancel")}
        </button>
      </div>
      <div
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-gray-100"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label={t("apply.progress_label")}
      >
        <div className="h-full bg-green-600 transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
