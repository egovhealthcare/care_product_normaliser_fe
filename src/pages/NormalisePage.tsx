import { useEffect, useMemo, useRef, useState } from "react";

import { ApiError } from "@/api/client";
import {
  getCurrentUser,
  getFacility,
  getProduct,
  listFacilityProducts,
  renameProduct,
} from "@/api/productKnowledge";
import ApplyProgress from "@/components/ApplyProgress";
import PermissionNotice from "@/components/PermissionNotice";
import PlanView from "@/components/PlanView";
import ReviewTable from "@/components/ReviewTable";
import { usePlugTranslation } from "@/i18n";
import { applyRenames, type ApplyApi, type ApplyResult } from "@/lib/apply";
import { downloadCsv, planCsv, reportCsv } from "@/lib/csv";
import { buildPlan, type PlanItem } from "@/lib/plan";
import {
  buildRows,
  editSuggestion,
  isTickable,
  type ReviewRow,
} from "@/lib/review";
import type { Facility } from "@/types/productKnowledge";

import "@/style.css";

type Phase = "idle" | "scanning" | "review" | "plan" | "applying" | "report";
type Filter = "all" | "changed" | "duplicates" | "trailing_zero";

const PAGE_STEP = 200;

const primaryButton =
  "rounded-md bg-green-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton =
  "rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";
const card = "rounded-lg border border-gray-200 bg-white p-4";

export default function NormalisePage({ facilityId }: { facilityId: string }) {
  const { t } = usePlugTranslation();

  const [facility, setFacility] = useState<Facility | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [contextError, setContextError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [noRead, setNoRead] = useState(false);

  const [phase, setPhase] = useState<Phase>("idle");
  const [scanProgress, setScanProgress] = useState({ loaded: 0, total: 0 });
  const [scanError, setScanError] = useState<string | null>(null);
  const [rows, setRows] = useState<ReviewRow[]>([]);

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [visible, setVisible] = useState(PAGE_STEP);

  const [results, setResults] = useState<ApplyResult[]>([]);
  const [applyTotal, setApplyTotal] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const [plan, setPlan] = useState<PlanItem[]>([]);
  const cancelRef = useRef(false);

  const noteApiError = (e: unknown) => {
    if (e instanceof ApiError && e.kind === "session_expired")
      setSessionExpired(true);
    if (e instanceof ApiError && e.kind === "forbidden") setNoRead(true);
  };

  const errorText = (e: unknown) =>
    e instanceof ApiError
      ? e.kind === "validation" && e.messages.length
        ? e.messages.join("; ")
        : t(`error.${e.kind}`)
      : t("error.other");

  useEffect(() => {
    let active = true;
    Promise.all([getCurrentUser(), getFacility(facilityId)])
      .then(([user, fac]) => {
        if (!active) return;
        setFacility(fac);
        setCanWrite(
          user.is_superuser ||
            (fac.root_org_permissions ?? []).includes(
              "can_write_product_knowledge",
            ),
        );
      })
      .catch((e) => {
        if (!active) return;
        noteApiError(e);
        setContextError(errorText(e));
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId]);

  useEffect(() => {
    if (phase !== "applying") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase]);

  const scan = async () => {
    setPhase("scanning");
    setScanError(null);
    setNoRead(false);
    setScanProgress({ loaded: 0, total: 0 });
    setResults([]);
    try {
      const products = await listFacilityProducts(facilityId, (loaded, total) =>
        setScanProgress({ loaded, total }),
      );
      setRows(buildRows(products, canWrite));
      setFilter("all");
      setSearch("");
      setVisible(PAGE_STEP);
      setPhase("review");
    } catch (e) {
      noteApiError(e);
      setScanError(errorText(e));
      setPhase("idle");
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "changed" && r.status !== "changed") return false;
      if (filter === "duplicates" && !r.duplicate) return false;
      if (filter === "trailing_zero" && r.trailingZeros.length === 0)
        return false;
      if (!q) return true;
      return (
        r.originalName.toLowerCase().includes(q) ||
        r.suggestedName.toLowerCase().includes(q)
      );
    });
  }, [rows, filter, search]);

  const counts = useMemo(
    () => ({
      total: rows.length,
      changed: rows.filter((r) => r.status === "changed").length,
      ticked: rows.filter((r) => r.ticked).length,
      duplicates: rows.filter((r) => r.duplicate).length,
      trailingZeros: rows.filter((r) => r.trailingZeros.length > 0).length,
    }),
    [rows],
  );

  const toggle = (slug: string, ticked: boolean) =>
    setRows((rs) =>
      rs.map((r) => (r.slug === slug && isTickable(r) ? { ...r, ticked } : r)),
    );
  const tickAllChanged = () =>
    setRows((rs) =>
      rs.map((r) => (isTickable(r) && !r.ticked ? { ...r, ticked: true } : r)),
    );
  const clearTicks = () =>
    setRows((rs) => rs.map((r) => (r.ticked ? { ...r, ticked: false } : r)));

  const showPlan = () => {
    setPlan(buildPlan(rows));
    setPhase("plan");
  };

  // Runs exactly the frozen plan, not the (editable) review rows.
  const apply = async () => {
    const jobs = plan.map(({ slug, oldName, newName }) => ({
      slug,
      oldName,
      newName,
    }));
    cancelRef.current = false;
    setCancelling(false);
    setResults([]);
    setApplyTotal(jobs.length);
    setPhase("applying");

    const api: ApplyApi = {
      getProduct: (slug) =>
        getProduct(slug).catch((e) => (noteApiError(e), Promise.reject(e))),
      renameProduct: (slug, payload) =>
        renameProduct(slug, payload).catch(
          (e) => (noteApiError(e), Promise.reject(e)),
        ),
    };
    const final = await applyRenames(jobs, {
      api,
      concurrency: 4,
      shouldStop: () => cancelRef.current,
      onResult: (r) => setResults((prev) => [...prev, r]),
    });
    setResults(final);
    setPhase("report");
  };

  const cancel = () => {
    cancelRef.current = true;
    setCancelling(true);
  };

  const summary = useMemo(() => {
    const by = (o: ApplyResult["outcome"]) =>
      results.filter((r) => r.outcome === o).length;
    return {
      updated: by("updated"),
      skippedChanged: by("skipped_changed"),
      skippedNotFound: by("skipped_not_found"),
      failed: by("failed"),
      cancelled: by("cancelled"),
      dropped: results.filter((r) => r.originalNameDropped).length,
    };
  }, [results]);

  const problems = results.filter(
    (r) => r.outcome !== "updated" && r.outcome !== "cancelled",
  );

  return (
    // All plug CSS is scoped under this class (see vite.config.ts).
    <div className="care-pn-root">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 p-4">
        <header>
          <h1 className="text-2xl font-semibold text-gray-900">
            {t("page.title")}
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            {facility
              ? t("page.subtitle", { facility: facility.name })
              : t("page.loading")}
          </p>
        </header>

        {sessionExpired && <PermissionNotice kind="session_expired" />}
        {noRead && <PermissionNotice kind="no_read" />}
        {contextError && !sessionExpired && !noRead && (
          <p role="alert" className="text-sm text-red-700">
            {contextError}
          </p>
        )}
        {facility && !canWrite && !noRead && (
          <PermissionNotice kind="read_only" />
        )}

        {(phase === "idle" || phase === "scanning") && (
          <section className={card}>
            <p className="text-sm text-gray-700">{t("scan.intro")}</p>
            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                className={primaryButton}
                onClick={scan}
                disabled={phase === "scanning" || !facility || sessionExpired}
              >
                {phase === "scanning" ? t("scan.scanning") : t("scan.button")}
              </button>
              {phase === "scanning" && (
                <span className="text-sm text-gray-600" aria-live="polite">
                  {t("scan.progress", scanProgress)}
                </span>
              )}
            </div>
            {scanError && !noRead && !sessionExpired && (
              <p role="alert" className="mt-3 text-sm text-red-700">
                {scanError}
              </p>
            )}
          </section>
        )}

        {phase === "review" && (
          <section className={`${card} flex flex-col gap-3`}>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-gray-700">
              <span>{t("counts.total", { count: counts.total })}</span>
              <span>{t("counts.changed", { count: counts.changed })}</span>
              <span>
                {t("counts.duplicates", { count: counts.duplicates })}
              </span>
              {counts.trailingZeros > 0 && (
                <span className="text-amber-800">
                  {t("counts.trailing_zeros", { count: counts.trailingZeros })}
                </span>
              )}
              <span className="font-semibold text-gray-900">
                {t("counts.ticked", { count: counts.ticked })}
              </span>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-sm text-gray-700">
                {t("filter.label")}
                <select
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value as Filter);
                    setVisible(PAGE_STEP);
                  }}
                  className="rounded-md border border-gray-300 bg-white py-1.5 pr-8 pl-2 text-sm"
                >
                  <option value="all">{t("filter.all")}</option>
                  <option value="changed">{t("filter.changed")}</option>
                  <option value="duplicates">{t("filter.duplicates")}</option>
                  <option value="trailing_zero">
                    {t("filter.trailing_zero")}
                  </option>
                </select>
              </label>
              <label className="flex grow flex-col gap-1 text-sm text-gray-700">
                {t("search.label")}
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setVisible(PAGE_STEP);
                  }}
                  placeholder={t("search.placeholder")}
                  className="rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                />
              </label>
              <button
                type="button"
                className={secondaryButton}
                onClick={tickAllChanged}
                disabled={!canWrite}
              >
                {t("actions.select_all_changed")}
              </button>
              <button
                type="button"
                className={secondaryButton}
                onClick={clearTicks}
                disabled={!canWrite}
              >
                {t("actions.clear")}
              </button>
              <button type="button" className={secondaryButton} onClick={scan}>
                {t("actions.scan_again")}
              </button>
              <button
                type="button"
                className={primaryButton}
                disabled={!canWrite || counts.ticked === 0 || sessionExpired}
                title={canWrite ? undefined : t("notice.read_only.body")}
                onClick={showPlan}
              >
                {t("actions.review_plan", { count: counts.ticked })}
              </button>
            </div>

            <ReviewTable
              rows={filtered.slice(0, visible)}
              disabled={!canWrite}
              onToggle={toggle}
              onEdit={(slug, value) =>
                setRows((rs) => editSuggestion(rs, slug, value))
              }
            />
            {filtered.length > visible && (
              <button
                type="button"
                className={`${secondaryButton} self-center`}
                onClick={() => setVisible((v) => v + PAGE_STEP)}
              >
                {t("table.show_more", {
                  shown: visible,
                  total: filtered.length,
                })}
              </button>
            )}
          </section>
        )}

        {phase === "plan" && (
          <PlanView
            plan={plan}
            facilityName={facility?.name ?? ""}
            onBack={() => setPhase("review")}
            onDownload={() =>
              downloadCsv(
                `product-name-normalisation-plan-${facilityId}.csv`,
                planCsv(plan),
              )
            }
            onApply={apply}
          />
        )}

        {phase === "applying" && (
          <ApplyProgress
            done={results.length}
            total={applyTotal}
            cancelling={cancelling}
            onCancel={cancel}
          />
        )}

        {phase === "report" && (
          <section className={`${card} flex flex-col gap-3`}>
            <h2 className="text-lg font-semibold text-gray-900">
              {t("report.title")}
            </h2>
            <ul className="grid grid-cols-2 gap-2 text-sm text-gray-700 sm:grid-cols-5">
              <li>{t("report.updated", { count: summary.updated })}</li>
              <li>
                {t("report.skipped_changed", { count: summary.skippedChanged })}
              </li>
              <li>
                {t("report.skipped_not_found", {
                  count: summary.skippedNotFound,
                })}
              </li>
              <li>{t("report.failed", { count: summary.failed })}</li>
              <li>{t("report.cancelled", { count: summary.cancelled })}</li>
            </ul>
            {summary.dropped > 0 && (
              <p className="text-sm text-amber-800">
                {t("report.dropped", { count: summary.dropped })}
              </p>
            )}
            {problems.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-600 uppercase">
                    <tr>
                      <th scope="col" className="px-3 py-2">
                        {t("table.current_name")}
                      </th>
                      <th scope="col" className="px-3 py-2">
                        {t("table.suggested_name")}
                      </th>
                      <th scope="col" className="px-3 py-2">
                        {t("report.result")}
                      </th>
                      <th scope="col" className="px-3 py-2">
                        {t("report.message")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {problems.map((r) => (
                      <tr key={r.slug}>
                        <td className="px-3 py-2 text-gray-700">{r.oldName}</td>
                        <td className="px-3 py-2 text-gray-700">{r.newName}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {t(`outcome.${r.outcome}`)}
                        </td>
                        <td className="px-3 py-2 text-gray-600">{r.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                className={secondaryButton}
                onClick={() =>
                  downloadCsv(
                    `product-name-normalisation-${facilityId}.csv`,
                    reportCsv(results),
                  )
                }
              >
                {t("report.download_csv")}
              </button>
              <button type="button" className={primaryButton} onClick={scan}>
                {t("actions.scan_again")}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
