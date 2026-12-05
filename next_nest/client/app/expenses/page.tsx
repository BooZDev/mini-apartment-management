import type { Metadata } from "next"
import { ExpensesWorkspace } from "@/components/expenses/expenses-workspace"

export const metadata: Metadata = {
  title: "Khoản chi",
}

export default function ExpensesPage() {
  return <ExpensesWorkspace />
}
