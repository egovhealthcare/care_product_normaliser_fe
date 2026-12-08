import { lazy, Suspense } from "react";

const NormalisePage = lazy(() => import("./pages/NormalisePage"));

const NavIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    width={16}
    height={16}
    className="size-4"
    aria-hidden="true"
  >
    <path d="M4 7V4h16v3" />
    <path d="M9 20h6" />
    <path d="M12 4v16" />
  </svg>
);

// All plug CSS is scoped under this class (see vite.config.ts) so it can't
// restyle host pages. The sidebar icon sits outside it, hence its inline size.
const SCOPE_CLASS = "care-pn-root";

const manifest = {
  plugin: "care_product_normaliser_fe",
  routes: {
    "/facility/:facilityId/normalise_product_names": ({ facilityId }: { facilityId: string }) => (
      <div className={SCOPE_CLASS}>
        <Suspense fallback={null}>
          <NormalisePage facilityId={facilityId} />
        </Suspense>
      </div>
    ),
  },
  // CARE 3.0 builds `/facility/${facilityId}/${url}`, so no leading slash.
  navItems: [{ name: "Normalise product names", url: "normalise_product_names", icon: <NavIcon /> }],
};

export default manifest;
