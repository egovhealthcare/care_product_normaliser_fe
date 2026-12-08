// Subset of CARE's product knowledge read/update specs used by this plug.
// Source: care/emr/resources/inventory/product_knowledge/spec.py

export type ProductNameType = "trade_name" | "alias" | "original_name" | "preferred";

export interface ProductName {
  name_type: ProductNameType;
  name: string;
}

export interface Coding {
  system?: string;
  code: string;
  display?: string;
}

export interface ProductKnowledge {
  id: string;
  slug: string;
  slug_config: { slug_value: string };
  name: string;
  names: ProductName[] | null;
  status: string;
  product_type: string;
  base_unit: Coding;
  is_instance_level: boolean;
}

export interface ProductKnowledgeRename {
  status: string;
  product_type: string;
  base_unit: Coding;
  slug_value: string;
  name: string;
  names: ProductName[];
}

/** CARE 3.0 list response: `count` and `results` only (no `next`/`previous` links). */
export interface Paginated<T> {
  count: number;
  results: T[];
}

export interface CurrentUser {
  username: string;
  is_superuser: boolean;
}

export interface Facility {
  id: string;
  name: string;
  root_org_permissions?: string[];
}
