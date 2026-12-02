"use client"

import { AuthGate } from "@/components/auth/auth-gate"
import { GlobalSearchBox } from "@/components/search/global-search-box"
import { hasAnyRole } from "@/lib/types/auth"

export default function SearchPage() {
  return (
    <AuthGate
      breadcrumbs={[{ label: "Tìm kiếm chung" }]}
      allow={(user) => hasAnyRole(user.roles, ["MANAGER", "ACCOUNTANT"])}
    >
      {(user) => <GlobalSearchBox isManager={user.roles.includes("MANAGER")} />}
    </AuthGate>
  )
}
