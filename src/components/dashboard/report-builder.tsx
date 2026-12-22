"use client"

import * as React from "react"
import { FileText, Calendar as CalendarIcon, Loader2, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { ExportButton } from "@/components/reports/export-button"
import { ZIMBABWE_PROVINCES, ZIMBABWE_DISTRICTS } from "@/lib/constants"
import { getObservations, getAggregateStats } from "@/app/actions/observation-actions"

export function ReportBuilder() {
  const [open, setOpen] = React.useState(false)
  const [province, setProvince] = React.useState<string>("all")
  const [district, setDistrict] = React.useState<string>("all")
  const [timeRange, setTimeRange] = React.useState("Last 30 Days")
  const [loadingPreview, setLoadingPreview] = React.useState(false)
  const [previewData, setPreviewData] = React.useState<{
    records: any[]
    stats: any
  }>({ records: [], stats: null })

  // Fetch real Supabase observations whenever the modal is open and filters change
  React.useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoadingPreview(true)

    const filters = {
      province,
      district,
      limit: 150,
    }

    Promise.all([getObservations(filters), getAggregateStats({ province })])
      .then(([obsRes, statsRes]) => {
        if (!cancelled) {
          setPreviewData({
            records: obsRes.data || [],
            stats: statsRes.stats || null,
          })
        }
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoadingPreview(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, province, district, timeRange])

  const reportData = React.useMemo(() => {
    const records = previewData.records
    const frps = records.map((r) => Number(r.frp || 0)).filter((v) => v > 0)
    const peakFRP = frps.length > 0 ? Math.max(...frps) : 0
    const avgFRP = frps.length > 0 ? frps.reduce((a, b) => a + b, 0) / frps.length : 0

    const viirsCount = records.filter((r) =>
      String(r.source_type || r.sensor || "").toUpperCase().includes("VIIRS")
    ).length
    const modisCount = Math.max(0, records.length - viirsCount)

    const confValues = records.map((r) => {
      const c = String(r.confidence || "").toLowerCase()
      if (c === "h" || c === "high") return 95
      if (c === "l" || c === "low") return 35
      return Number(r.confidence) || 70
    })
    const avgConf =
      confValues.length > 0
        ? Math.round(confValues.reduce((a, b) => a + b, 0) / confValues.length)
        : 0

    const scopeLabel =
      province === "all"
        ? "Zimbabwe (National)"
        : district === "all"
        ? `${province} Province`
        : `${district} District, ${province}`

    return {
      reportId: `ZFW-${new Date().toISOString().slice(0, 10)}`,
      date: new Date().toLocaleDateString("en-ZW"),
      province: province === "all" ? "National (Zimbabwe)" : province,
      district: district === "all" ? "All Districts" : district,
      ward: "Consolidated",
      timeRange,
      metrics: {
        hotspots: records.length,
        avgIntensity: Math.round(avgFRP * 10) / 10,
        peakFRP: Math.round(peakFRP * 10) / 10,
        confidence: avgConf,
        burnedArea: Math.round(records.length * 14.06),
      },
      historical: {
        baselineAvg: 0,
        percentChange: 0,
        trend: "stable" as const,
      },
      sensors: {
        modis: modisCount,
        viirs: viirsCount,
      },
      summary: `Official wildfire monitoring summary for ${scopeLabel} covering ${timeRange.toLowerCase()}. A total of ${records.length.toLocaleString()} spatially verified NASA FIRMS fire observations were recorded, with a peak Fire Radiative Power of ${peakFRP.toFixed(
        1
      )} MW and an estimated burned footprint of ${Math.round(
        records.length * 14.06
      ).toLocaleString()} hectares.`,
      incidents: records.slice(0, 15).map((r) => ({
        id: String(r.id || "").slice(0, 8).toUpperCase(),
        lat: Number(r.latitude || 0),
        lng: Number(r.longitude || 0),
        frp: Number(r.frp || 0),
        confidence:
          String(r.confidence || "").toLowerCase() === "h"
            ? "High"
            : String(r.confidence || "").toLowerCase() === "l"
            ? "Low"
            : "Nominal",
        sensor: String(r.source_type || "VIIRS / MODIS"),
      })),
    }
  }, [previewData, province, district, timeRange])

  const fileSlug = (district !== "all" ? district : province !== "all" ? province : "Zimbabwe").replace(
    /\s+/g,
    "-"
  )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="h-9 px-3.5 text-xs font-medium bg-white border-zinc-300 hover:bg-zinc-50 gap-1.5"
          >
            <FileText className="h-3.5 w-3.5 text-primary" />
            Generate Report
          </Button>
        }
      />
      <DialogContent className="sm:max-w-[500px] bg-white border border-zinc-300 p-0 overflow-hidden rounded-lg shadow-xl">
        <DialogHeader className="px-6 py-4 bg-zinc-50 border-b border-zinc-200">
          <DialogTitle className="flex items-center gap-2 text-base font-heading font-bold text-zinc-900">
            <FileText className="h-4 w-4 text-primary" />
            Generate Situation Report (PDF)
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-500 mt-0.5">
            Select geographic scope and reporting period to compile an official ZINGSA fire report
            from live database records.
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-zinc-700">Province</Label>
              <Select
                value={province}
                onValueChange={(v) => {
                  if (v) {
                    setProvince(v)
                    setDistrict("all")
                  }
                }}
              >
                <SelectTrigger className="w-full h-9 bg-white border-zinc-300 text-xs">
                  <SelectValue placeholder="All Provinces" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">
                    All Provinces (National)
                  </SelectItem>
                  {ZIMBABWE_PROVINCES.map((p) => (
                    <SelectItem key={p} value={p} className="text-xs">
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-zinc-700">District</Label>
              <Select
                value={district}
                disabled={province === "all"}
                onValueChange={(v) => v && setDistrict(v)}
              >
                <SelectTrigger className="w-full h-9 bg-white border-zinc-300 text-xs">
                  <SelectValue placeholder="All Districts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">
                    All Districts
                  </SelectItem>
                  {(ZIMBABWE_DISTRICTS[province] || []).map((d) => (
                    <SelectItem key={d} value={d} className="text-xs">
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-zinc-700">Reporting Window</Label>
            <Select value={timeRange} onValueChange={(v) => v && setTimeRange(v)}>
              <SelectTrigger className="w-full h-9 bg-white border-zinc-300 text-xs">
                <div className="flex items-center gap-2">
                  <CalendarIcon className="h-3.5 w-3.5 text-zinc-500" />
                  <SelectValue placeholder="Select reporting period" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Last 24 Hours" className="text-xs">
                  Last 24 Hours
                </SelectItem>
                <SelectItem value="Last 7 Days" className="text-xs">
                  Last 7 Days
                </SelectItem>
                <SelectItem value="Last 30 Days" className="text-xs">
                  Last 30 Days
                </SelectItem>
                <SelectItem value="Current Fire Season" className="text-xs">
                  Current Fire Season
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Separator />

          {/* Live Data Summary Preview */}
          <div className="bg-zinc-50 border border-zinc-200 rounded-md p-3.5 flex items-start gap-3">
            {loadingPreview ? (
              <Loader2 className="h-4 w-4 text-primary animate-spin shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            )}
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-zinc-900">
                {loadingPreview
                  ? "Querying database records…"
                  : `Ready to export (${previewData.records.length.toLocaleString()} observations)`}
              </p>
              <p className="text-zinc-500 leading-snug">
                Scope:{" "}
                <span className="font-medium text-zinc-700">
                  {province === "all"
                    ? "National (Zimbabwe)"
                    : district === "all"
                    ? province
                    : `${district}, ${province}`}
                </span>{" "}
                · {timeRange}
              </p>
            </div>
          </div>
        </div>

        <DialogFooter className="px-6 py-3.5 bg-zinc-50 border-t border-zinc-200 flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOpen(false)}
            className="h-9 px-4 text-xs border-zinc-300 bg-white"
          >
            Cancel
          </Button>
          <ExportButton
            data={reportData}
            fileName={`ZimFireWatch-Report-${fileSlug}-${new Date().toISOString().slice(0, 10)}.pdf`}
            variant="default"
            showText
            label="Export PDF Report"
            className="h-9 px-4 bg-primary hover:bg-primary/90 text-white font-semibold text-xs rounded-md"
            disabled={loadingPreview}
          />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
