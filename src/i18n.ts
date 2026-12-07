import { useTranslation } from "react-i18next";

/** i18n namespace the host registers for this plug (meta.name / slug). */
export const NS = "care_product_normaliser_fe";

export const usePlugTranslation = () => useTranslation(NS);
