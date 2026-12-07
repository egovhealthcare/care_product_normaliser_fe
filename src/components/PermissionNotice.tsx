import { usePlugTranslation } from "@/i18n";

type NoticeKind = "read_only" | "no_read" | "session_expired";

const TONE: Record<NoticeKind, string> = {
  read_only: "border-amber-200 bg-amber-50 text-amber-900",
  no_read: "border-red-200 bg-red-50 text-red-900",
  session_expired: "border-red-200 bg-red-50 text-red-900",
};

export default function PermissionNotice({ kind }: { kind: NoticeKind }) {
  const { t } = usePlugTranslation();
  return (
    <div role="alert" className={`rounded-lg border p-4 text-sm ${TONE[kind]}`}>
      <p className="font-semibold">{t(`notice.${kind}.title`)}</p>
      <p className="mt-1">{t(`notice.${kind}.body`)}</p>
    </div>
  );
}
