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
    // Plug CSS is scoped to the plug page, so size the sidebar icon inline.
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

const manifest = {
  plugin: "care_product_normaliser_fe",
  routes: {
    "/facility/:facilityId/normalise_product_names": ({
      facilityId,
    }: {
      facilityId: string;
    }) => (
      <Suspense fallback={null}>
        <NormalisePage facilityId={facilityId} />
      </Suspense>
    ),
  },
  // CARE 3.0 builds `/facility/${facilityId}/${url}`, so no leading slash.
  navItems: [
    {
      name: "Normalise product names",
      url: "normalise_product_names",
      icon: <NavIcon />,
    },
  ],
};

export default manifest;
