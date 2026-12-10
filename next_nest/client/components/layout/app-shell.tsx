"use client"

import {
  Banknote,
  BarChart3,
  Building2,
  CalendarClock,
  ChevronRight,
  ChevronsUpDown,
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
import { Fragment, useState } from "react"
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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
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

type NavLink = {
  label: string
  href: string
  icon: LucideIcon
  /** Chưa có màn hình thì chỉ báo đang phát triển. */
  ready?: boolean
  visible?: (user: User) => boolean
}

/** Mục cha thả xuống, gom các trang cùng việc; vai trò chỉ thấy một mục con thì hiện thẳng mục con đó. */
type NavParent = {
  label: string
  icon: LucideIcon
  children: NavLink[]
}

type NavEntry = NavLink | NavParent

function isNavParent(entry: NavEntry): entry is NavParent {
  return "children" in entry
}

// Thông tin tài khoản, Đổi mật khẩu, Đăng xuất nằm trong menu của người dùng ở chân thanh bên
const NAV_GROUPS: { title: string; items: NavEntry[] }[] = [
  {
    title: "Tài khoản & Hệ thống",
    items: [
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
      {
        label: "Yêu cầu cần xử lý",
        href: "/requests",
        icon: ClipboardCheck,
        ready: true,
        visible: (u) => hasAnyRole(u.roles, ["MANAGER"]),
      },
      {
        label: "Phòng & người ở",
        icon: Building2,
        children: [
          { label: "Căn hộ & Phòng trọ", href: "/rooms", icon: Building2, ready: true, visible: (u) => canViewRooms(u.roles) },
          {
            label: "Người ở",
            href: "/occupants",
            icon: Users,
            ready: true,
            visible: (u) => !["NONE", "NAME_ONLY"].includes(getOccupantVisibility(u.roles)),
          },
        ],
      },
      {
        label: "Hợp đồng thuê",
        href: "/contracts",
        icon: FileText,
        ready: true,
        visible: (u) => canViewContracts(u.roles),
      },
      {
        label: "Điện nước",
        icon: Zap,
        children: [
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
        ],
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
        label: "Kỳ thu & hóa đơn",
        icon: ReceiptText,
        children: [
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
            label: "Khoản phát sinh",
            href: "/billing/extra-charges",
            icon: PlusCircle,
            ready: true,
            visible: (u) => hasAnyRole(u.roles, ["MANAGER"]),
          },
        ],
      },
      {
        label: "Thanh toán & phiếu",
        icon: Wallet,
        children: [
          {
            label: "Thanh toán",
            href: "/payments",
            icon: Wallet,
            ready: true,
            visible: (u) => canViewPayments(u.roles),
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
    ],
  },
  {
    title: "Báo cáo & Thống kê",
    items: [
      {
        label: "Báo cáo",
        icon: BarChart3,
        children: [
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
    ],
  },
]

/** Lọc theo vai trò; mục cha không còn mục con thì ẩn, còn đúng một mục con thì hiện thẳng mục con. */
function visibleEntries(entries: NavEntry[], user: User): NavEntry[] {
  return entries.flatMap<NavEntry>((entry) => {
    if (!isNavParent(entry)) return !entry.visible || entry.visible(user) ? [entry] : []
    const children = entry.children.filter((child) => !child.visible || child.visible(user))
    if (children.length === 0) return []
    if (children.length === 1) return [children[0]]
    return [{ ...entry, children }]
  })
}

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

const ACTIVE_ITEM_CLASS = "data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground"

function notReady(label: string) {
  toast.info(`Chức năng "${label}" đang phát triển`)
}

function NavLinkButton({ item, pathname }: { item: NavLink; pathname: string }) {
  const active = isActivePath(pathname, item.href)
  return (
    <SidebarMenuItem>
      {item.ready ? (
        <SidebarMenuButton asChild tooltip={item.label} isActive={active} className={ACTIVE_ITEM_CLASS}>
          <Link href={item.href} aria-current={active ? "page" : undefined}>
            <item.icon />
            <span>{item.label}</span>
          </Link>
        </SidebarMenuButton>
      ) : (
        <SidebarMenuButton tooltip={item.label} className="text-muted-foreground" onClick={() => notReady(item.label)}>
          <item.icon />
          <span>{item.label}</span>
        </SidebarMenuButton>
      )}
    </SidebarMenuItem>
  )
}

function NavParentItem({ entry, pathname, iconOnly }: { entry: NavParent; pathname: string; iconOnly: boolean }) {
  const hasActive = entry.children.some((child) => isActivePath(pathname, child.href))

  // Thanh bên thu về dạng biểu tượng: bấm mục cha mở danh sách mục con bên phải
  if (iconOnly) {
    return (
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton tooltip={entry.label} isActive={hasActive} className={ACTIVE_ITEM_CLASS}>
              <entry.icon />
              <span>{entry.label}</span>
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start" className="w-auto min-w-52">
            <DropdownMenuLabel className="text-xs text-muted-foreground">{entry.label}</DropdownMenuLabel>
            {entry.children.map((child) => {
              const active = isActivePath(pathname, child.href)
              return child.ready ? (
                <DropdownMenuItem key={child.href} asChild className={active ? "font-semibold" : undefined}>
                  <Link href={child.href} aria-current={active ? "page" : undefined}>
                    <child.icon />
                    {child.label}
                  </Link>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem key={child.href} onSelect={() => notReady(child.label)}>
                  <child.icon />
                  {child.label}
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    )
  }

  return (
    <Collapsible asChild defaultOpen={hasActive} className="group/collapsible">
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton tooltip={entry.label}>
            <entry.icon />
            <span>{entry.label}</span>
            <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 motion-reduce:transition-none" />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {entry.children.map((child) => {
              const active = isActivePath(pathname, child.href)
              return (
                <SidebarMenuSubItem key={child.href}>
                  {child.ready ? (
                    <SidebarMenuSubButton asChild isActive={active} className={`h-8 ${ACTIVE_ITEM_CLASS}`}>
                      <Link href={child.href} aria-current={active ? "page" : undefined}>
                        <span>{child.label}</span>
                      </Link>
                    </SidebarMenuSubButton>
                  ) : (
                    <SidebarMenuSubButton asChild className="h-8 text-muted-foreground">
                      <button type="button" onClick={() => notReady(child.label)}>
                        <span>{child.label}</span>
                      </button>
                    </SidebarMenuSubButton>
                  )}
                </SidebarMenuSubItem>
              )
            })}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}

function SidebarNav({ user }: { user: User }) {
  const pathname = usePathname()
  const { state, isMobile } = useSidebar()
  const iconOnly = state === "collapsed" && !isMobile

  return (
    <SidebarContent className="py-2">
      {NAV_GROUPS.map((group) => {
        const entries = visibleEntries(group.items, user)
        if (entries.length === 0) return null
        return (
          <SidebarGroup key={group.title}>
            <SidebarGroupLabel className="uppercase tracking-wider">{group.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {entries.map((entry) =>
                  isNavParent(entry) ? (
                    <NavParentItem key={entry.label} entry={entry} pathname={pathname} iconOnly={iconOnly} />
                  ) : (
                    <NavLinkButton key={entry.href} item={entry} pathname={pathname} />
                  ),
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )
      })}
    </SidebarContent>
  )
}

function UserMenu({ user, initials, roleLabel }: { user: User; initials: string; roleLabel: string }) {
  const logout = useLogout()
  const { state, isMobile } = useSidebar()
  const iconOnly = state === "collapsed" && !isMobile

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" tooltip={`${user.fullName} (${roleLabel})`}>
              <Avatar className="size-8 shrink-0">
                <AvatarFallback className="bg-primary text-xs font-medium text-primary-foreground">{initials}</AvatarFallback>
              </Avatar>
              <span className="grid min-w-0 flex-1 leading-tight">
                <span className="truncate text-sm font-semibold">{user.fullName}</span>
                <span className="truncate text-xs text-muted-foreground">{roleLabel}</span>
              </span>
              <ChevronsUpDown className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side={iconOnly ? "right" : "top"} align={iconOnly ? "end" : "start"} className="min-w-56">
            <DropdownMenuLabel className="font-normal">
              <span className="block truncate text-sm font-semibold text-foreground">{user.fullName}</span>
              <span className="block truncate text-xs text-muted-foreground">@{user.username}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/account">
                <UserCircle2 />
                Thông tin tài khoản
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/change-password">
                <KeyRound />
                Đổi mật khẩu
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              disabled={logout.isPending}
              onSelect={(event) => {
                // Giữ menu mở để thấy trạng thái đang đăng xuất
                event.preventDefault()
                logout.mutate()
              }}
            >
              <LogOut />
              {logout.isPending ? "Đang đăng xuất…" : "Đăng xuất"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

/** SidebarProvider ghi trạng thái thu gọn vào cookie nhưng không tự đọc lại. */
function readSidebarOpen() {
  if (typeof document === "undefined") return true
  return !document.cookie.split("; ").includes("sidebar_state=false")
}

export function AppShell({ user, breadcrumbs, children }: { user: User; breadcrumbs: Crumb[]; children: React.ReactNode }) {
  const roleLabel = formatPrimaryRole(user.roles)
  const initials = initialsOf(user.fullName)
  // Mỗi trang dựng lại AppShell; giữ thanh bên thu gọn khi chuyển trang hoặc tải lại
  const [sidebarOpen] = useState(readSidebarOpen)

  return (
    <SidebarProvider defaultOpen={sidebarOpen}>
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

        <SidebarNav user={user} />

        <SidebarFooter className="border-t">
          <UserMenu user={user} initials={initials} roleLabel={roleLabel} />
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
                      {/* Dưới lg chỉ còn tên trang hiện tại nên ẩn cả dấu phân cách */}
                      {index > 0 && <BreadcrumbSeparator className="hidden shrink-0 lg:block" />}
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
