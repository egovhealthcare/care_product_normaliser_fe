import type {
  CurrentUser,
  Facility,
  Paginated,
  ProductKnowledge,
  ProductKnowledgeRename,
} from "@/types/productKnowledge";

import { request } from "./client";

const PAGE_SIZE = 200; // backend max_limit

export const getCurrentUser = () => request<CurrentUser>("GET", "/api/v1/users/getcurrentuser/");

export const getFacility = (facilityId: string) =>
  request<Facility>("GET", `/api/v1/facility/${encodeURIComponent(facilityId)}/`);

/** Every product knowledge entry owned by the facility (instance-wide entries excluded). */
export async function listFacilityProducts(
  facilityId: string,
  onProgress?: (loaded: number, total: number) => void,
): Promise<ProductKnowledge[]> {
  const all: ProductKnowledge[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const params = new URLSearchParams({
      facility: facilityId,
      limit: String(PAGE_SIZE),
      offset: String(offset),
    });
    const page = await request<Paginated<ProductKnowledge>>(
      "GET",
      `/api/v1/product_knowledge/?${params}`,
    );
    all.push(...page.results);
    onProgress?.(all.length, page.count);
    if (!page.next || page.results.length === 0) break;
  }
  return all.filter((p) => !p.is_instance_level);
}

export const getProduct = (slug: string) =>
  request<ProductKnowledge>("GET", `/api/v1/product_knowledge/${encodeURIComponent(slug)}/`);

export const renameProduct = (slug: string, payload: ProductKnowledgeRename) =>
  request<ProductKnowledge>(
    "PUT",
    `/api/v1/product_knowledge/${encodeURIComponent(slug)}/`,
    payload,
  );
