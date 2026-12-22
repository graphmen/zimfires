"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Bell,
  Flame,
  History,
  LayoutDashboard,
  Map,
  RefreshCw,
  TreePine,
  TrendingUp,
  TriangleAlert,
} from "lucide-react"

import { cn } from "@/lib/utils"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  useSidebar,
} from "@/components/ui/sidebar"
import { syncFirmsData } from "@/app/actions/sync-firms"
import { toast } from "sonner"

const navItems = [
  {
    title: "Monitoring",
    items: [
      { title: "Map Explorer", icon: Map, url: "/" },
      { title: "Dashboard", icon: LayoutDashboard, url: "/dashboard" },
      { title: "Sync NASA FIRMS", icon: RefreshCw, url: "#", action: "sync" },
    ],
  },
  {
    title: "Analytics",
    items: [
      { title: "Fire Trends", icon: TrendingUp, url: "/trends" },
      { title: "Fire History", icon: History, url: "/history" },
    ],
  },
  {
    title: "Management",
    items: [
      { title: "National Parks", icon: TreePine, url: "/national-parks" },
      { title: "Alerts & Risk Zones", icon: Bell, url: "/alerts" },
    ],
  },
]

export function AppSidebar() {
  const pathname = usePathname()
  const [isSyncing, startSync] = React.useTransition()
  const { state } = useSidebar()
  const isCollapsed = state === "collapsed"

  const handleSync = () => {
    startSync(async () => {
      const result = await syncFirmsData()
      if (result.success) {
        toast.success(`NASA FIRMS sync complete (${result.processed} records processed).`)
      } else {
        toast.error(`Sync failed: ${result.note || "Unable to reach NASA FIRMS API"}`)
      }
    })
  }

  return (
    <Sidebar collapsible="icon" className="border-r border-zinc-200 bg-white">
      <div className="flex flex-col h-full bg-white">
        {!isCollapsed && (
          <div className="flex h-16 items-center px-4 border-b border-zinc-200 bg-white">
            <Link href="/" className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                <Flame className="h-4 w-4 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-heading font-bold text-zinc-900 leading-tight tracking-tight">
                  ZimFireWatch
                </span>
                <span className="text-[11px] font-medium text-zinc-500 leading-tight">
                  ZINGSA · v2.0
                </span>
              </div>
            </Link>
          </div>
        )}
        <SidebarContent className={cn("bg-transparent px-1.5", isCollapsed ? "pt-3" : "pt-2")}>
          {navItems.map((group) => (
            <SidebarGroup key={group.title} className="py-2">
              <SidebarGroupLabel className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider px-2.5 mb-1">
                {group.title}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => {
                    const isActive =
                      item.url !== "#" &&
                      (item.url === "/"
                        ? pathname === "/"
                        : pathname.startsWith(item.url))

                    return (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          render={
                            item.action === "sync" ? (
                              <button
                                onClick={handleSync}
                                disabled={isSyncing}
                                className="w-full text-left"
                              />
                            ) : (
                              <Link href={item.url} />
                            )
                          }
                          tooltip={item.title}
                          isActive={isActive}
                          className={cn(
                            "h-9 rounded-md transition-colors",
                            isActive
                              ? "bg-primary/10 text-primary font-semibold"
                              : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
                          )}
                        >
                          {item.action === "sync" && isSyncing ? (
                            <RefreshCw className="h-4 w-4 animate-spin text-primary" />
                          ) : (
                            <item.icon
                              className={cn(
                                "h-4 w-4",
                                isActive ? "text-primary" : "text-zinc-500"
                              )}
                            />
                          )}
                          <span className="text-[13px] font-medium">
                            {item.action === "sync" && isSyncing ? "Syncing..." : item.title}
                          </span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        {!isCollapsed && (
          <SidebarFooter className="border-t border-zinc-200 px-4 py-3">
            <div className="flex items-center justify-between text-[11px] text-zinc-500">
              <span className="font-medium">NASA FIRMS NRT</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Active
              </span>
            </div>
          </SidebarFooter>
        )}
      </div>
    </Sidebar>
  )
}
