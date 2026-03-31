// lib/types.ts
import type { Database } from "@/lib/database.types"

export type Project = Database["public"]["Tables"]["lc_projects"]["Row"]
