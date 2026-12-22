"use client"

import * as React from "react"
import Link from "next/link"
import {
  Flame,
  AlertTriangle,
  Cloud,
  Info,
  ShieldAlert,
  Database,
} from "lucide-react"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog"
import { DataPortal } from "./data-portal"

export function TopHeader() {
  const [currentTime, setCurrentTime] = React.useState<string>("")
  const [currentDate, setCurrentDate] = React.useState<string>("")

  React.useEffect(() => {
    const updateClock = () => {
      const now = new Date()
      setCurrentTime(
        now.toLocaleTimeString("en-ZW", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }) + " CAT"
      )
      setCurrentDate(
        now.toLocaleDateString("en-ZW", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      )
    }
    updateClock()
    const timer = setInterval(updateClock, 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <header className="sticky top-0 z-50 flex h-16 items-center justify-between gap-4 bg-primary px-4 sm:px-6 text-white border-b border-white/10">
      <div className="flex items-center gap-3">
        <SidebarTrigger className="text-white/80 hover:text-white hover:bg-white/10" />

        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 border border-white/15">
            <Flame className="h-5 w-5 text-orange-400" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-baseline gap-2">
              <h1 className="text-base sm:text-lg font-heading font-bold tracking-tight leading-none text-white">
                ZimFireWatch
              </h1>
              <span className="hidden sm:inline text-[11px] font-medium text-emerald-200/80">
                v2.0
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-white/75 leading-tight mt-0.5">
              National Wildfire Detection &amp; Monitoring System · ZINGSA
            </p>
          </div>
        </Link>
      </div>

      <div className="flex items-center gap-4 sm:gap-5">
        {/* Sensor Status */}
        <div className="hidden lg:flex items-center gap-2 rounded-md bg-black/20 border border-white/10 px-3 py-1.5 text-xs font-medium text-white/95">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span>NASA FIRMS · VIIRS &amp; MODIS</span>
        </div>

        {/* Date/Time Section */}
        <div className="hidden xl:flex flex-col items-end text-right leading-tight">
          <span className="text-[11px] font-medium text-white/70">{currentDate}</span>
          <span className="text-xs font-semibold tabular-nums text-white">
            {currentTime || "--:--:-- CAT"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Dialog>
            <DialogTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-white/85 hover:text-white hover:bg-white/10 h-9 px-2.5 gap-1.5 text-xs font-medium"
                  title="Operational Notice & Data Disclaimer"
                >
                  <Info className="h-4 w-4" />
                  <span className="hidden md:inline">Notice</span>
                </Button>
              }
            />
            <DialogContent className="sm:max-w-[500px] bg-white border-zinc-200 text-zinc-900 p-0 overflow-hidden shadow-xl">
              <DialogHeader className="px-6 py-5 bg-zinc-50 border-b border-zinc-200">
                <DialogTitle className="flex items-center gap-2.5 text-zinc-900 font-heading font-bold text-lg">
                  <ShieldAlert className="h-5 w-5 text-orange-600" />
                  Operational Notice &amp; Data Disclaimer
                </DialogTitle>
                <DialogDescription className="text-zinc-500 text-xs mt-1">
                  Zimbabwe National Geospatial and Space Agency (ZINGSA)
                </DialogDescription>
              </DialogHeader>

              <div className="px-6 py-5 space-y-5">
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-700">
                    Data Validation &amp; Latency
                  </h4>
                  <p className="text-sm text-zinc-600 leading-relaxed">
                    Active fire detections are derived from NASA FIRMS (VIIRS 375m and MODIS 1 km)
                    satellite overpasses with typical near real-time latency of up to 3 hours.
                    Selected spatial layers are continuously validated against ground observations.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-orange-50 border border-orange-200/80 space-y-1.5">
                  <div className="flex items-center gap-2 text-orange-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-semibold uppercase tracking-wide">
                      Emergency Response Limitation
                    </span>
                  </div>
                  <p className="text-xs text-orange-950/80 leading-relaxed">
                    This platform is designed for monitoring, early warning, and situational
                    awareness. It should not be relied upon as the sole basis for immediate
                    life-safety decisions.
                  </p>
                </div>

                <div className="space-y-3 pt-3 border-t border-zinc-200">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-700">
                    Authorized Response Agencies
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="flex items-center gap-2.5 p-3 rounded-lg bg-zinc-50 border border-zinc-200">
                      <ShieldAlert className="h-4 w-4 text-orange-600 shrink-0" />
                      <div className="flex flex-col">
                        <span className="text-xs font-semibold text-zinc-900">
                          Civil Protection Unit
                        </span>
                        <span className="text-[11px] text-zinc-500">Department of Response</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 p-3 rounded-lg bg-zinc-50 border border-zinc-200">
                      <Flame className="h-4 w-4 text-primary shrink-0" />
                      <div className="flex flex-col">
                        <span className="text-xs font-semibold text-zinc-900">EMA Zimbabwe</span>
                        <span className="text-[11px] text-zinc-500">
                          Environmental Management Agency
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 text-xs text-zinc-600 pt-1">
                    <Cloud className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      Heavy cloud cover, dense smoke plumes, or thick forest canopy may obscure
                      satellite thermal sensors and prevent active fire detection.
                    </p>
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <DataPortal>
            <Button
              variant="ghost"
              size="sm"
              className="text-white/85 hover:text-white hover:bg-white/10 h-9 px-2.5 gap-1.5 text-xs font-medium"
              title="Open Data Portal"
            >
              <Database className="h-4 w-4" />
              <span className="hidden md:inline">Data Portal</span>
            </Button>
          </DataPortal>
        </div>
      </div>
    </header>
  )
}
