"use client"

import {
  Banknote,
  BarChart3,
  Building2,
  CalendarClock,
  CircleDollarSign,
  ClipboardCheck,
  ClipboardList,
  FileDiff,
  FileText,
  Gauge,
  HandCoins,
  KeyRound,
  LogOut,
  PlusCircle,
  ReceiptText,
  ScrollText,
  Search,
  Undo2,
  UserCircle2,
  UserCog,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Fragment } from "react"
import { toast } from "sonner"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { AshesMark } from "@/components/brand/ashes-mark"
import { NotificationBell } from "@/components/notifications/notification-bell"
import { ThemeToggle } from "@/components/theme-toggle"
import { useLogout } from "@/hooks/use-auth"
import {
  canManageUsers,
  canViewBilling,
  canViewContracts,
  canViewPayments,
  canViewOccupancyReport,
  canViewRooms,
  formatPrimaryRole,
  hasAnyRole,
  isTenant,
  type User,
} from "@/lib/types/auth"
import { getOccupantVisibility } from "@/lib/types/occupants"

export type Crumb = { label: string; href?: string }

type NavItem = {
  label: string
  href: string
  icon: LucideIcon
  /** Chưa có màn hình thì chỉ báo đang phát triển. */
  ready?: boolean
  visible?: (user: User) => boolean
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Tài khoản & Hệ thống",
    items: [
      { label: "Đổi mật khẩu", href: "/change-password", icon: KeyRound, ready: true },
      { label: "Thông tin tài khoản", href: "/account", icon: UserCircle2, ready: true },
      {
        label: "Quản lý tài khoản",
        href: "/users",
        icon: UserCog,
        ready: true,
        visible: (u) => canManageUsers(u.roles),
      },
      {
        label: "Nhật ký hoạt động",
        href: "/audit-logs",
        icon: ScrollText,
        ready: true,
        visible: (u) => hasAnyRole(u.roles, ["OWNER"]),
      },
    ],
  },
  {
    title: "Người thuê",
    items: [
      { label: "Hóa đơn của tôi", href: "/me/invoices", icon: ReceiptText, ready: true, visible: (u) => isTenant(u.roles) },
      { label: "Yêu cầu của tôi", href: "/me/requests", icon: ClipboardList, ready: true, visible: (u) => isTenant(u.roles) },
      // Cùng đường dẫn với mục của nhân viên; trang tự hiện phần của người thuê
      { label: "Người ở", href: "/occupants", icon: Users, ready: true, visible: (u) => getOccupantVisibility(u.roles) === "NAME_ONLY" },
      {
        label: "Hợp đồng thuê",
        href: "/contracts",
        icon: FileText,
        ready: true,
        visible: (u) => isTenant(u.roles) && !canViewContracts(u.roles),
      },
    ],
  },
  {
    title: "Quản lý vận hành",
    items: [
      {
        label: "Tìm kiếm chung",
        href: "/search",
        icon: Search,
        ready: true,
        visible: (u) => hasAnyRole(u.roles, ["MANAGER", "ACCOUNTANT"]),
      },
      { label: "Căn hộ & Phòng trọ", href: "/rooms", icon: Building2, ready: true, visible: (u) => canViewRooms(u.roles) },
      {
        label: "Người ở",
        href: "/occupants",
        icon: Users,
        ready: true,
        visible: (u) => !["NONE", "NAME_ONLY"].includes(getOccupantVisibility(u.roles)),
      },
      {
        label: "Yêu cầu cần xử lý",
        href: "/requests",
        icon: ClipboardCheck,
        ready: true,
        visible: (u) => hasAnyRole(u.roles, ["MANAGER"]),
      },
      {
        label: "Hợp đồng thuê",
        href: "/contracts",
        icon: FileText,
        ready: true,
        visible: (u) => canViewContracts(u.roles),
      },
      {
        label: "Dịch vụ & Điện nước",
        href: "/utilities",
        icon: Zap,
        ready: true,
        visible: (u) => u.roles.includes("MANAGER"),
      },
      {
        label: "Phiếu thay công tơ",
        href: "/meter-replacements",
        icon: Gauge,
        ready: true,
        visible: (u) => hasAnyRole(u.roles, ["MANAGER", "OWNER", "ACCOUNTANT"]),
      },
      {
        label: "Bảng giá khoản thu",
        href: "/charge-types",
        icon: CircleDollarSign,
        ready: true,
        visible: (u) => u.roles.some((role) => role === "OWNER" || role === "MANAGER" || role === "ACCOUNTANT"),
      },
      {
        label: "Khoản chi",
        href: "/expenses",
        icon: Banknote,
        ready: true,
        visible: (u) => hasAnyRole(u.roles, ["OWNER", "ACCOUNTANT"]),
      },
    ],
  },
  {
    title: "Hóa đơn & Thu phí",
    items: [
      {
        label: "Kỳ thu & Lập hóa đơn",
        href: "/billing-periods",
        icon: CalendarClock,
        ready: true,
        visible: (u) => canViewBilling(u.roles),
      },
      {
        label: "Hóa đơn",
        href: "/invoices",
        icon: ReceiptText,
        ready: true,
        visible: (u) => canViewBilling(u.roles),
      },
      {
        label: "Thanh toán",
        href: "/payments",
        icon: Wallet,
        ready: true,
        visible: (u) => canViewPayments(u.roles),
      },
      {
        label: "Khoản phát sinh",
        href: "/billing/extra-charges",
        icon: PlusCircle,
        ready: true,
        visible: (u) => hasAnyRole(u.roles, ["MANAGER"]),
      },
      {
        label: "Phiếu điều chỉnh",
        href: "/adjustments",
        icon: FileDiff,
        ready: true,
        visible: (u) => hasAnyRole(u.roles, ["ACCOUNTANT", "MANAGER", "OWNER"]),
      },
      {
        label: "Phiếu hoàn tiền",
        href: "/refunds",
        icon: Undo2,
        ready: true,
        visible: (u) => hasAnyRole(u.roles, ["ACCOUNTANT", "MANAGER", "OWNER"]),
      },
    ],
  },
  {
    title: "Báo cáo & Thống kê",
    items: [
      {
        label: "Công nợ theo phòng",
        href: "/reports/debts",
        icon: HandCoins,
        ready: true,
        visible: (u) => hasAnyRole(u.roles, ["ACCOUNTANT", "OWNER"]),
      },
      {
        label: "Báo cáo lấp đầy",
        href: "/reports/occupancy",
        icon: Building2,
        ready: true,
        visible: (u) => canViewOccupancyReport(u.roles),
      },
      {
        label: "Doanh thu theo tháng",
        href: "/reports/revenue",
        icon: BarChart3,
        ready: true,
        visible: (u) => hasAnyRole(u.roles, ["OWNER"]),
      },
      {
        label: "Thu, chi và lợi nhuận",
        href: "/reports/profit",
        icon: CircleDollarSign,
        ready: true,
        visible: (u) => hasAnyRole(u.roles, ["OWNER"]),
      },
    ],
  },
]

function initialsOf(fullName: string) {
  return fullName
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}

function isActivePath(pathname: string, href: string) {
  if (href === "/occupants") return pathname === href || /^\/rooms\/[^/]+\/occupants/.test(pathname)
  return pathname === href || (pathname.startsWith(`${href}/`) && !pathname.endsWith("/occupants"))
}

export function AppShell({ user, breadcrumbs, children }: { user: User; breadcrumbs: Crumb[]; children: React.ReactNode }) {
  const pathname = usePathname()
  const logout = useLogout()
  const roleLabel = formatPrimaryRole(user.roles)
  const initials = initialsOf(user.fullName)

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader className="h-14 justify-center border-b">
          <Link href="/" className="flex items-center gap-2.5 px-0.5">
            <AshesMark className="size-8" />
            <span className="min-w-0 leading-tight group-data-[collapsible=icon]:hidden">
              <span className="block text-base font-extrabold tracking-[0.18em] text-primary">ASHES</span>
              <span className="block truncate text-[11px] text-muted-foreground">Quản lý chung cư mini</span>
            </span>
          </Link>
        </SidebarHeader>

        <SidebarContent className="py-2">
          {NAV_GROUPS.map((group) => {
            const items = group.items.filter((item) => !item.visible || item.visible(user))
            if (items.length === 0) return null
            return (
              <SidebarGroup key={group.title}>
                <SidebarGroupLabel className="uppercase tracking-wider">{group.title}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {items.map((item) => (
                      <SidebarMenuItem key={item.href}>
                        {item.ready ? (
                          <SidebarMenuButton
                            asChild
                            tooltip={item.label}
                            isActive={isActivePath(pathname, item.href)}
                            className="data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground"
                          >
                            <Link href={item.href}>
                              <item.icon />
                              <span>{item.label}</span>
                            </Link>
                          </SidebarMenuButton>
                        ) : (
                          <SidebarMenuButton
                            tooltip={item.label}
                            className="text-muted-foreground"
                            onClick={() => toast.info(`Chức năng "${item.label}" đang phát triển`)}
                          >
                            <item.icon />
                            <span>{item.label}</span>
                          </SidebarMenuButton>
                        )}
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )
          })}
        </SidebarContent>

        <SidebarFooter className="border-t">
          <div className="flex items-center gap-2.5 px-1 py-1">
            <Avatar className="size-8 shrink-0">
              <AvatarFallback className="bg-primary text-xs font-medium text-primary-foreground">{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-sm font-semibold">{user.fullName}</p>
              <p className="truncate text-xs text-muted-foreground">{roleLabel}</p>
            </div>
          </div>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Đăng xuất"
                disabled={logout.isPending}
                onClick={() => logout.mutate()}
                className="text-destructive hover:text-destructive"
              >
                <LogOut />
                <span>{logout.isPending ? "Đang đăng xuất…" : "Đăng xuất"}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-card px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-1 h-4" />
            <Breadcrumb className="min-w-0">
              <BreadcrumbList className="flex-nowrap">
                {breadcrumbs.map((crumb, index) => {
                  const isLast = index === breadcrumbs.length - 1
                  return (
                    <Fragment key={`${crumb.label}-${index}`}>
                      {index > 0 && (
                        <BreadcrumbSeparator className={isLast ? "shrink-0" : "hidden shrink-0 lg:block"} />
                      )}
                      <BreadcrumbItem className={isLast ? "min-w-0" : "hidden shrink-0 whitespace-nowrap lg:inline-flex"}>
                        {isLast ? (
                          <BreadcrumbPage className="truncate font-semibold" title={crumb.label}>
                            {crumb.label}
                          </BreadcrumbPage>
                        ) : crumb.href ? (
                          <BreadcrumbLink asChild>
                            <Link href={crumb.href}>{crumb.label}</Link>
                          </BreadcrumbLink>
                        ) : (
                          <span>{crumb.label}</span>
                        )}
                      </BreadcrumbItem>
                    </Fragment>
                  )
                })}
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {!user.mustChangePassword && <NotificationBell key={user.id} user={user} />}
            <ThemeToggle />
            <div className="flex items-center gap-2.5" title={`${user.fullName} (${roleLabel})`}>
              <div className="hidden text-right sm:block">
                <p className="text-xs leading-none font-medium">{user.fullName}</p>
                <p className="mt-1 text-[11px] leading-none text-muted-foreground">@{user.username}</p>
              </div>
              <Avatar className="size-8">
                <AvatarFallback className="bg-primary text-xs font-medium text-primary-foreground">{initials}</AvatarFallback>
              </Avatar>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-8">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  )
}
