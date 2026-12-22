"use client"

import * as React from "react"
import Link from "next/link"
import {
  Flame,
  Map as MapIcon,
  ShieldCheck,
  RefreshCw,
  Search,
  ExternalLink,
  Database,
  Loader2,
  Bell,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { BarList } from "@tremor/react"
import { RiskGauge } from "@/components/dashboard/risk-gauge"
import { ReportBuilder } from "@/components/dashboard/report-builder"
import { useHotspots } from "@/hooks/use-hotspots"
import { formatDistanceToNow } from "date-fns"
import { getAlertRules, getTriggeredAlerts } from "@/app/actions/alert-actions"
import { syncFirmsData } from "@/app/actions/sync-firms"
import { toast } from "sonner"
import { Separator } from "@/components/ui/separator"
import { getObservations, getAggregateStats } from "@/app/actions/observation-actions"

export default function DashboardPage() {
  const { hotspots, loading: hotspotsLoading } = useHotspots()
  const [alertRulesCount, setAlertRulesCount] = React.useState(0)
  const [triggeredAlerts, setTriggeredAlerts] = React.useState<any[]>([])
  const [liveStats, setLiveStats] = React.useState<any>(null)
  const [recentObs, setRecentObs] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [isSyncing, setIsSyncing] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [lastSyncedAt, setLastSyncedAt] = React.useState<Date>(new Date())

  const fetchData = React.useCallback(async () => {
    try {
      const [rules, alerts, stats, obs] = await Promise.all([
        getAlertRules(),
        getTriggeredAlerts(),
        getAggregateStats({}),
        getObservations({ limit: 15 }),
      ])
      setAlertRulesCount(rules.filter((r) => r.is_active).length)
      setTriggeredAlerts(alerts)
      setLiveStats(stats.stats)
      setRecentObs(obs.data)
      setLastSyncedAt(new Date())
    } catch (err) {
      console.error("Failed to fetch dashboard data:", err)
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleSyncFeed = async () => {
    setIsSyncing(true)
    toast.promise(syncFirmsData(), {
      loading: "Synchronizing NASA FIRMS observations…",
      success: (result) => {
        setIsSyncing(false)
        fetchData()
        return result.success
          ? `NASA FIRMS synchronized (${result.processed} records processed).`
          : "Sync complete: no new detections in the current window."
      },
      error: (err) => {
        setIsSyncing(false)
        return `Synchronization failed: ${err.message}`
      },
    })
  }

  // Calculate composite Risk Score (0-100)
  const riskScore = React.useMemo(() => {
    if (hotspots.length === 0) return 5
    const highConf = hotspots.filter((h) => h.confidence === "high").length
    const score = Math.min(100, hotspots.length / 2 + highConf * 2)
    return Math.round(score)
  }, [hotspots])

  const regionalData = React.useMemo(() => {
    const provinces = [
      "Manicaland",
      "Mashonaland Central",
      "Mashonaland East",
      "Mashonaland West",
      "Masvingo",
      "Matabeleland North",
      "Matabeleland South",
      "Midlands",
      "Harare",
      "Bulawayo",
    ]

    const counts: Record<string, number> = {}
    provinces.forEach((p) => (counts[p] = 0))

    hotspots.forEach((h) => {
      const prov = h.province || "Unknown"
      if (prov === "Unknown") return
      const matchedProv = provinces.find((p) => p.toLowerCase() === prov.toLowerCase())
      if (matchedProv) {
        counts[matchedProv] += 1
      }
    })

    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
  }, [hotspots])

  const sensorSummary = React.useMemo(() => {
    const viirs = hotspots.filter((h: any) =>
      String(h.sensor || h.instrument || "VIIRS").toUpperCase().includes("VIIRS")
    ).length
    const modis = Math.max(0, hotspots.length - viirs)
    const highConf = hotspots.filter((h: any) =>
      ["high", "h"].includes(String(h.confidence || "").toLowerCase())
    ).length
    return { viirs, modis, highConf }
  }, [hotspots])

  const filteredObservations = React.useMemo(() => {
    if (!searchQuery.trim()) return recentObs
    const q = searchQuery.toLowerCase()
    return recentObs.filter(
      (obs) =>
        String(obs.id || "").toLowerCase().includes(q) ||
        String(obs.province || "").toLowerCase().includes(q) ||
        String(obs.district || "").toLowerCase().includes(q)
    )
  }, [recentObs, searchQuery])

  if (loading && hotspots.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[70vh] bg-zinc-50">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 text-primary animate-spin" />
          <p className="text-sm font-medium text-zinc-600">Loading fire monitoring dashboard…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-full bg-zinc-100/80">
      {/* Page Sub-Header */}
      <div className="bg-white border-b border-zinc-300 px-6 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-4">
          <div>
            <h2 className="text-lg font-heading font-bold text-zinc-900 leading-tight">
              National Fire Operations Dashboard
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Near real-time NASA FIRMS monitoring · Updated{" "}
              {formatDistanceToNow(lastSyncedAt, { addSuffix: true })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <ReportBuilder />
          <Button
            onClick={handleSyncFeed}
            disabled={isSyncing}
            size="sm"
            className="h-9 px-4 bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs rounded-md"
          >
            <RefreshCw className={cn("mr-2 h-3.5 w-3.5", isSyncing && "animate-spin")} />
            {isSyncing ? "Syncing…" : "Sync NASA FIRMS"}
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-5 sm:p-6 space-y-5 max-w-[1600px] w-full mx-auto">
        {/* Compact Summary KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Active Detections</span>
              <span className="text-[10px] font-medium text-primary">VIIRS &amp; MODIS</span>
            </div>
            <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
              {hotspotsLoading ? "—" : hotspots.length.toLocaleString()}
            </p>
          </div>

          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Active Alert Rules</span>
              <span className="text-[10px] font-medium text-orange-700">
                {triggeredAlerts.length} triggered
              </span>
            </div>
            <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
              {alertRulesCount}
            </p>
          </div>

          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Peak Brightness</span>
              <span className="text-[10px] text-zinc-500">Max Temp</span>
            </div>
            <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
              {liveStats?.peakBrightness !== undefined
                ? `${Number(liveStats.peakBrightness).toFixed(1)} K`
                : "—"}
            </p>
          </div>

          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Est. Burned Area</span>
              <span className="text-[10px] text-zinc-500">Archive</span>
            </div>
            <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
              {liveStats?.estimatedArea !== undefined
                ? `${Number(liveStats.estimatedArea).toLocaleString()} ha`
                : "—"}
            </p>
          </div>

          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs col-span-2 md:col-span-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Mean Brightness</span>
              <span className="text-[10px] text-zinc-500">Average</span>
            </div>
            <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
              {liveStats?.avgBrightness !== undefined
                ? `${Number(liveStats.avgBrightness).toFixed(1)} K`
                : "—"}
            </p>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-12 gap-5">
          {/* Left Column: Recent Observations & Provincial Breakdown */}
          <div className="col-span-12 lg:col-span-8 space-y-5">
            {/* Recent Observations Table */}
            <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs overflow-hidden flex flex-col">
              <div className="px-5 py-3.5 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/60">
                <div className="flex items-center gap-2.5">
                  <Database className="h-4 w-4 text-primary" />
                  <div>
                    <h3 className="text-sm font-heading font-semibold text-zinc-900">
                      Recent Fire Observations
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Latest satellite detections stored in PostGIS database
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative w-56">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter by province or district…"
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-md py-1.5 pl-8 pr-3 text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-primary placeholder:text-zinc-400"
                    />
                  </div>
                  <Link
                    href="/history"
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 transition-colors"
                  >
                    Full Archive
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50/70">
                      <th className="px-5 py-3 text-xs font-semibold text-zinc-600">Record ID</th>
                      <th className="px-5 py-3 text-xs font-semibold text-zinc-600">Date</th>
                      <th className="px-5 py-3 text-xs font-semibold text-zinc-600">Province</th>
                      <th className="px-5 py-3 text-xs font-semibold text-zinc-600">District</th>
                      <th className="px-5 py-3 text-xs font-semibold text-zinc-600">FRP (MW)</th>
                      <th className="px-5 py-3 text-xs font-semibold text-zinc-600 text-right">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredObservations.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-10 text-center text-xs text-zinc-500">
                          No observations match the current filter.
                        </td>
                      </tr>
                    ) : (
                      filteredObservations.map((obs, i) => (
                        <tr key={obs.id || i} className="hover:bg-zinc-50/80 transition-colors">
                          <td className="px-5 py-3 text-xs font-mono font-medium text-zinc-700">
                            {obs.id ? String(obs.id).slice(0, 8).toUpperCase() : "—"}
                          </td>
                          <td className="px-5 py-3 text-xs text-zinc-600 tabular-nums">
                            {obs.observation_time
                              ? new Date(obs.observation_time).toLocaleDateString()
                              : "—"}
                          </td>
                          <td className="px-5 py-3 text-xs font-medium text-zinc-900">
                            {obs.province || "Unassigned"}
                          </td>
                          <td className="px-5 py-3 text-xs text-zinc-600">
                            {obs.district || "—"}
                          </td>
                          <td className="px-5 py-3 text-xs font-semibold text-zinc-900 tabular-nums">
                            {obs.frp !== undefined && obs.frp !== null
                              ? Number(obs.frp).toFixed(1)
                              : "—"}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <Badge
                              variant="outline"
                              className="text-[11px] font-medium bg-orange-50 text-orange-700 border-orange-200"
                            >
                              Recorded
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom Charts Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs p-5">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-zinc-200">
                  <div>
                    <h3 className="text-sm font-heading font-semibold text-zinc-900">
                      Provincial Hotspot Distribution
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Active detections by administrative province
                    </p>
                  </div>
                  <MapIcon className="h-4 w-4 text-zinc-400" />
                </div>
                <BarList data={regionalData} className="mt-2" color="emerald" showAnimation={true} />
              </div>

              <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs p-5 flex flex-col">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-zinc-200">
                  <div>
                    <h3 className="text-sm font-heading font-semibold text-zinc-900">
                      National Fire Risk Index
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Composite score from hotspot volume and high-confidence detections
                    </p>
                  </div>
                  <ShieldCheck className="h-4 w-4 text-orange-600" />
                </div>
                <div className="flex-1 flex items-center justify-center py-2">
                  <RiskGauge value={riskScore} />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Sensor Breakdown & Operational Summary */}
          <div className="col-span-12 lg:col-span-4 space-y-5">
            <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs p-5 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
                <div>
                  <h3 className="text-sm font-heading font-semibold text-zinc-900">
                    Sensor &amp; Coverage Summary
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">Current NASA FIRMS telemetry</p>
                </div>
                <Badge
                  variant="outline"
                  className="bg-emerald-50 text-primary border-emerald-200 text-xs font-medium"
                >
                  National
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 bg-zinc-50 rounded-lg border border-zinc-200/80">
                  <span className="text-xs text-zinc-500 block">VIIRS (375m)</span>
                  <span className="text-xl font-heading font-bold text-zinc-900 tabular-nums mt-1 block">
                    {sensorSummary.viirs.toLocaleString()}
                  </span>
                  <span className="text-[11px] text-primary">S-NPP / NOAA-20 / 21</span>
                </div>

                <div className="p-3.5 bg-zinc-50 rounded-lg border border-zinc-200/80">
                  <span className="text-xs text-zinc-500 block">MODIS (1 km)</span>
                  <span className="text-xl font-heading font-bold text-zinc-900 tabular-nums mt-1 block">
                    {sensorSummary.modis.toLocaleString()}
                  </span>
                  <span className="text-[11px] text-zinc-500">Terra &amp; Aqua</span>
                </div>

                <div className="p-3.5 bg-zinc-50 rounded-lg border border-zinc-200/80">
                  <span className="text-xs text-zinc-500 block">High Confidence</span>
                  <span className="text-xl font-heading font-bold text-orange-700 tabular-nums mt-1 block">
                    {sensorSummary.highConf.toLocaleString()}
                  </span>
                  <span className="text-[11px] text-zinc-500">Verified thermal anomalies</span>
                </div>

                <div className="p-3.5 bg-zinc-50 rounded-lg border border-zinc-200/80">
                  <span className="text-xs text-zinc-500 block">Admin Coverage</span>
                  <span className="text-xl font-heading font-bold text-zinc-900 tabular-nums mt-1 block">
                    10 / 59
                  </span>
                  <span className="text-[11px] text-zinc-500">Provinces / Districts</span>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-700">Quick Navigation</span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <Link
                    href="/"
                    className="flex items-center justify-between p-3 rounded-lg border border-zinc-200 hover:bg-zinc-50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <Flame className="h-4 w-4 text-orange-600" />
                      <span className="text-xs font-medium text-zinc-800">
                        Open Interactive Fire Map
                      </span>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
                  </Link>
                  <Link
                    href="/alerts"
                    className="flex items-center justify-between p-3 rounded-lg border border-zinc-200 hover:bg-zinc-50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <Bell className="h-4 w-4 text-primary" />
                      <span className="text-xs font-medium text-zinc-800">
                        Manage Automated Alert Rules
                      </span>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
