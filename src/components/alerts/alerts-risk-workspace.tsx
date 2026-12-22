"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import {
  Plus,
  Bell,
  Trash2,
  Edit2,
  ShieldCheck,
  Search,
  RefreshCw,
  Globe,
  TriangleAlert,
  Download,
  Info,
  ShieldAlert,
  Loader2,
  X,
} from "lucide-react"
import { formatDistanceToNow } from "date-fns"
import { toast } from "sonner"
import { pdf } from "@react-pdf/renderer"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { AlertRuleForm } from "@/components/alerts/alert-rule-form"
import { TacticalDossier } from "@/components/reports/tactical-dossier"
import {
  getAlertRules,
  deleteAlertRule,
  toggleAlertRule,
  getTriggeredAlerts,
  resolveAlert,
  type AlertRule,
} from "@/app/actions/alert-actions"
import { getProvinceRiskData } from "@/app/actions/observation-actions"
import { ZIMBABWE_PROVINCES } from "@/lib/constants"

const FireMap = dynamic(() => import("@/components/fire-map").then((mod) => mod.FireMap), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full bg-zinc-100 flex items-center justify-center">
      <span className="text-xs font-medium text-zinc-500">Loading provincial risk map…</span>
    </div>
  ),
})

interface AlertsRiskWorkspaceProps {
  defaultTab?: "triggered" | "rules" | "risk-zones"
}

export function AlertsRiskWorkspace({ defaultTab = "triggered" }: AlertsRiskWorkspaceProps) {
  const [activeTab, setActiveTab] = React.useState<string>(defaultTab)

  // Alerts state
  const [rules, setRules] = React.useState<AlertRule[]>([])
  const [triggered, setTriggered] = React.useState<any[]>([])
  const [alertsLoading, setAlertsLoading] = React.useState(true)
  const [isDialogOpen, setIsDialogOpen] = React.useState(false)
  const [editingRule, setEditingRule] = React.useState<AlertRule | null>(null)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedProvince, setSelectedProvince] = React.useState("all")

  // Risk zones state
  const [riskZones, setRiskZones] = React.useState<any[]>([])
  const [activeZone, setActiveZone] = React.useState<any>(null)
  const [riskLoading, setRiskLoading] = React.useState(true)
  const [isExporting, setIsExporting] = React.useState(false)
  const [isRefreshing, setIsRefreshing] = React.useState(false)
  const [mapBasemap, setMapBasemap] = React.useState<"osm" | "satellite" | "hybrid">("satellite")

  const fetchAll = React.useCallback(async (showToast = false) => {
    try {
      const [rulesData, triggeredData, riskResult] = await Promise.all([
        getAlertRules(),
        getTriggeredAlerts(),
        getProvinceRiskData(),
      ])
      setRules(rulesData)
      setTriggered(triggeredData)
      if (!riskResult.error && Array.isArray(riskResult.data)) {
        setRiskZones(riskResult.data)
        setActiveZone((prev: any) => prev || riskResult.data[0] || null)
      }
      if (showToast) toast.success("Alerts and provincial risk data refreshed.")
    } catch (error) {
      console.error(error)
      if (showToast) toast.error("Failed to refresh alerts and risk data.")
    } finally {
      setAlertsLoading(false)
      setRiskLoading(false)
      setIsRefreshing(false)
    }
  }, [])

  React.useEffect(() => {
    fetchAll(false)
  }, [fetchAll])

  const handleRefresh = () => {
    setIsRefreshing(true)
    fetchAll(true)
  }

  const handleDelete = async (id: string) => {
    toast.promise(deleteAlertRule(id), {
      loading: "Deleting alert rule…",
      success: () => {
        fetchAll(false)
        return "Alert rule deleted."
      },
      error: "Failed to delete alert rule.",
    })
  }

  const handleToggle = async (id: string, current: boolean) => {
    toast.promise(toggleAlertRule(id, !current), {
      loading: `${!current ? "Activating" : "Pausing"} alert rule…`,
      success: () => {
        fetchAll(false)
        return `Alert rule ${!current ? "activated" : "paused"}.`
      },
      error: "Failed to update alert rule.",
    })
  }

  const handleResolve = async (id: string) => {
    toast.promise(resolveAlert(id), {
      loading: "Resolving alert…",
      success: () => {
        fetchAll(false)
        return "Alert marked as resolved."
      },
      error: "Failed to resolve alert.",
    })
  }

  const handleEdit = (rule: AlertRule) => {
    setEditingRule(rule)
    setIsDialogOpen(true)
  }

  const handleExportRiskReport = async () => {
    if (!activeZone) return
    try {
      setIsExporting(true)
      const fileName = `Fire-Risk-Report-${activeZone.name.replace(/\s+/g, "_")}.pdf`
      const dossierData = {
        reportId: `RISK-${new Date().toISOString().slice(0, 10)}`,
        date: new Date().toLocaleDateString(),
        province: activeZone.name,
        district: "Provincial Summary",
        ward: "Consolidated",
        timeRange: "Current Assessment",
        metrics: {
          hotspots: Math.max(0, Math.floor((activeZone.riskScore || 0) / 10)),
          avgIntensity: activeZone.riskScore || 0,
          peakFRP: Math.round((activeZone.riskScore || 0) * 1.5),
          confidence: 85,
        },
        historical: {
          baselineAvg: 5,
          percentChange: 0,
          trend: "stable" as const,
        },
        sensors: { modis: 4, viirs: 8 },
        summary: `Provincial wildfire risk assessment for ${activeZone.name}. Current composite risk score: ${
          activeZone.riskScore
        }/100 (${activeZone.threatLevel || "Monitored"}). Primary factors: ${(
          activeZone.factors || []
        ).join(", ")}.`,
        incidents: [],
      }

      const doc = <TacticalDossier data={dossierData as any} />
      const blob = await pdf(doc).toBlob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = fileName
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      toast.success("Provincial risk report downloaded.")
    } catch (error) {
      console.error("Report Export Error:", error)
      toast.error("Failed to generate PDF report.")
    } finally {
      setIsExporting(false)
    }
  }

  const filteredTriggered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return triggered.filter((a) => {
      if (
        selectedProvince !== "all" &&
        String(a.province || "").toLowerCase() !== selectedProvince.toLowerCase()
      ) {
        return false
      }
      if (
        q &&
        !String(a.province || "").toLowerCase().includes(q) &&
        !String(a.district || "").toLowerCase().includes(q) &&
        !String(a.location_name || "").toLowerCase().includes(q) &&
        !String(a.alert_rules?.name || "").toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })
  }, [triggered, searchQuery, selectedProvince])

  const filteredRules = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return rules.filter((r) => {
      if (
        selectedProvince !== "all" &&
        r.province_filter &&
        r.province_filter.toLowerCase() !== selectedProvince.toLowerCase()
      ) {
        return false
      }
      if (
        q &&
        !String(r.name || "").toLowerCase().includes(q) &&
        !String(r.province_filter || "").toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })
  }, [rules, searchQuery, selectedProvince])

  const activeRulesCount = rules.filter((r) => r.is_active).length
  const highRiskProvincesCount = riskZones.filter((z) => (z.riskScore || 0) >= 60).length

  if (alertsLoading && riskLoading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh] bg-zinc-100/80">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 text-primary animate-spin" />
          <p className="text-sm font-medium text-zinc-600">
            Loading alerts and provincial risk zones…
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-full bg-zinc-100/80">
      {/* Page Sub-Header */}
      <div className="bg-white border-b border-zinc-300 px-6 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div>
          <h1 className="text-lg font-heading font-bold text-zinc-900 leading-tight">
            Alerts &amp; Provincial Risk Zones
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Manage automated NASA FIRMS alert thresholds, resolve active fire alerts, and monitor
            provincial fire risk
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Dialog
            open={isDialogOpen}
            onOpenChange={(open) => {
              setIsDialogOpen(open)
              if (!open) setEditingRule(null)
            }}
          >
            <DialogTrigger
              render={
                <Button className="h-9 px-3.5 font-semibold text-xs bg-orange-600 hover:bg-orange-700 text-white">
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  New Alert Rule
                </Button>
              }
            />
            <DialogContent className="sm:max-w-[580px] border border-zinc-300 shadow-xl rounded-lg overflow-hidden p-0">
              <DialogHeader className="px-6 py-4 bg-primary text-white m-0">
                <DialogTitle className="text-base font-heading font-bold">
                  {editingRule ? "Edit Alert Rule" : "Create Alert Rule"}
                </DialogTitle>
                <DialogDescription className="text-white/80 text-xs mt-0.5">
                  {editingRule
                    ? "Update monitoring thresholds and notification criteria."
                    : "Define automated fire detection thresholds for a selected region."}
                </DialogDescription>
              </DialogHeader>
              <div className="p-6">
                <AlertRuleForm
                  initialData={editingRule || undefined}
                  onSuccess={() => {
                    setIsDialogOpen(false)
                    setEditingRule(null)
                    fetchAll(false)
                  }}
                />
              </div>
            </DialogContent>
          </Dialog>

          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="h-9 px-3.5 font-medium text-xs bg-white border border-zinc-300 hover:bg-zinc-50"
          >
            <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", isRefreshing && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Full-Width Tabbed Workspace */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
        <div className="bg-white border-b border-zinc-300 px-6 sm:px-8 overflow-x-auto">
          <TabsList className="bg-transparent border-none h-11 p-0 gap-6 whitespace-nowrap">
            <TabsTrigger
              value="triggered"
              className="h-11 px-1 rounded-none bg-transparent shadow-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary text-xs font-semibold text-zinc-600 gap-2"
            >
              <Bell className="h-3.5 w-3.5" />
              Triggered Alerts
              {triggered.length > 0 && (
                <Badge className="bg-orange-600 text-white h-4 px-1.5 text-[10px] font-semibold">
                  {triggered.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="rules"
              className="h-11 px-1 rounded-none bg-transparent shadow-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary text-xs font-semibold text-zinc-600 gap-2"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Alert Rules ({rules.length})
            </TabsTrigger>
            <TabsTrigger
              value="risk-zones"
              className="h-11 px-1 rounded-none bg-transparent shadow-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary text-xs font-semibold text-zinc-600 gap-2"
            >
              <TriangleAlert className="h-3.5 w-3.5" />
              Provincial Risk Zones ({riskZones.length})
            </TabsTrigger>
          </TabsList>
        </div>

        {/* TAB 1: TRIGGERED ALERTS (Full-Width) */}
        <TabsContent
          value="triggered"
          className="m-0 p-5 sm:p-6 max-w-[1600px] w-full mx-auto space-y-5"
        >
          {/* Compact KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Active Alerts</span>
                <span className="text-[10px] text-orange-700 font-medium">Unresolved</span>
              </div>
              <p className="text-xl font-heading font-bold text-orange-700 tabular-nums leading-tight mt-1">
                {triggered.length}
              </p>
            </div>

            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Active Alert Rules</span>
                <span className="text-[10px] text-primary font-medium">
                  of {rules.length} total
                </span>
              </div>
              <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
                {activeRulesCount}
              </p>
            </div>

            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Elevated Risk Provinces</span>
                <span className="text-[10px] text-zinc-500">Score &ge; 60</span>
              </div>
              <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
                {highRiskProvincesCount}
              </p>
            </div>

            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">National Coverage</span>
                <span className="text-[10px] text-primary font-medium">NASA FIRMS NRT</span>
              </div>
              <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
                10 Provinces
              </p>
            </div>
          </div>

          {/* Search & Province Filter */}
          <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs p-3.5 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
              <Input
                placeholder="Filter alerts by location, district, or rule name…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 bg-zinc-50 border-zinc-300 text-xs"
              />
            </div>
            <Select value={selectedProvince} onValueChange={(v) => v && setSelectedProvince(v)}>
              <SelectTrigger className="h-9 w-[180px] bg-white border-zinc-300 text-xs font-medium">
                <Globe className="mr-2 h-3.5 w-3.5 text-primary" />
                <SelectValue placeholder="Province" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  All Provinces
                </SelectItem>
                {ZIMBABWE_PROVINCES.map((p) => (
                  <SelectItem key={p} value={p} className="text-xs">
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Triggered Alerts Table */}
          <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-zinc-50 border-b border-zinc-200">
                  <TableRow className="hover:bg-transparent border-none">
                    <TableHead className="text-xs font-semibold text-zinc-600 h-10 pl-5">
                      Detected
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-zinc-600 h-10">
                      Location
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-zinc-600 h-10">Rule</TableHead>
                    <TableHead className="text-xs font-semibold text-zinc-600 h-10">
                      Intensity
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-zinc-600 h-10">
                      Severity
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold text-zinc-600 h-10 pr-5">
                      Action
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTriggered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-14 text-center">
                        <div className="flex flex-col items-center gap-2.5">
                          <div className="h-11 w-11 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                            <ShieldCheck className="h-5 w-5 text-primary" />
                          </div>
                          <p className="text-sm font-semibold text-zinc-800">No Active Alerts</p>
                          <p className="text-xs text-zinc-500">
                            All configured alert rules are currently clear for the selected filter.
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTriggered.map((alert) => (
                      <TableRow
                        key={alert.id}
                        className="hover:bg-zinc-50 transition-colors border-b border-zinc-100"
                      >
                        <TableCell className="pl-5 py-3">
                          <div className="font-medium text-xs text-zinc-900 tabular-nums">
                            {formatDistanceToNow(new Date(alert.detected_at), { addSuffix: true })}
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {new Date(alert.detected_at).toLocaleTimeString()}
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <div className="font-medium text-xs text-zinc-900">
                            {alert.district
                              ? `${alert.district}, ${alert.province}`
                              : alert.location_name}
                          </div>
                          {alert.ward && (
                            <div className="text-[11px] text-zinc-500">Ward {alert.ward}</div>
                          )}
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className="text-[11px] font-medium border-zinc-300 bg-zinc-50 text-zinc-700"
                          >
                            {alert.alert_rules?.name || "Manual Alert"}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3">
                          <div className="text-xs font-semibold text-zinc-900 tabular-nums">
                            {alert.frp} MW
                          </div>
                          <div className="text-[11px] text-zinc-500 capitalize">
                            {alert.confidence} confidence
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className={cn(
                              "h-5 px-2 text-[11px] font-medium capitalize",
                              alert.severity === "critical"
                                ? "bg-red-50 text-red-700 border-red-300"
                                : alert.severity === "high"
                                ? "bg-orange-50 text-orange-700 border-orange-300"
                                : alert.severity === "medium"
                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                : "bg-emerald-50 text-primary border-emerald-300"
                            )}
                          >
                            {alert.severity}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right pr-5 py-3">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs font-medium border-zinc-300 hover:bg-zinc-100"
                            onClick={() => handleResolve(alert.id)}
                          >
                            Resolve
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: ALERT RULES (Full-Width) */}
        <TabsContent
          value="rules"
          className="m-0 p-5 sm:p-6 max-w-[1600px] w-full mx-auto space-y-5"
        >
          <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs overflow-hidden">
            <div className="px-5 py-3 border-b border-zinc-200 bg-zinc-50/70 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-zinc-700">
                Configured Automated Alert Rules ({filteredRules.length})
              </span>
              <span className="text-xs text-zinc-500">
                Evaluated automatically on each NASA FIRMS satellite ingestion
              </span>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-zinc-50 border-b border-zinc-200">
                  <TableRow className="hover:bg-transparent border-none">
                    <TableHead className="text-xs font-semibold text-zinc-600 h-10 pl-5">
                      Rule Name
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-zinc-600 h-10">
                      Severity
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-zinc-600 h-10">
                      Geographic Scope
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-zinc-600 h-10">
                      Trigger Thresholds
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-zinc-600 h-10">
                      Status
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold text-zinc-600 h-10 pr-5">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRules.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-14 text-center">
                        <div className="flex flex-col items-center gap-3">
                          <Bell className="h-6 w-6 text-zinc-400" />
                          <p className="text-sm font-semibold text-zinc-800">
                            No Alert Rules Configured
                          </p>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsDialogOpen(true)}
                            className="h-8 text-xs border-zinc-300"
                          >
                            Create First Rule
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRules.map((rule) => (
                      <TableRow
                        key={rule.id}
                        className="hover:bg-zinc-50 transition-colors border-b border-zinc-100"
                      >
                        <TableCell className="pl-5 py-3">
                          <div className="font-semibold text-xs text-zinc-900">{rule.name}</div>
                          <div className="text-[11px] font-mono text-zinc-500">
                            {rule.id?.substring(0, 8)}
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className={cn(
                              "h-5 px-2 text-[11px] font-medium capitalize",
                              rule.severity === "critical"
                                ? "bg-red-50 text-red-700 border-red-300"
                                : rule.severity === "high"
                                ? "bg-orange-50 text-orange-700 border-orange-300"
                                : rule.severity === "medium"
                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                : "bg-emerald-50 text-primary border-emerald-300"
                            )}
                          >
                            {rule.severity}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3 text-xs text-zinc-800">
                          {rule.park_only
                            ? "Protected Areas Only"
                            : rule.province_filter || "Nationwide"}
                        </TableCell>
                        <TableCell className="py-3">
                          <div className="text-xs font-medium text-zinc-800 tabular-nums">
                            FRP &ge; {rule.min_frp} MW
                          </div>
                          <div className="text-[11px] text-zinc-500 capitalize">
                            {rule.min_confidence} min confidence
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <div className="flex items-center gap-2.5">
                            <Switch
                              checked={rule.is_active}
                              onCheckedChange={() => handleToggle(rule.id!, rule.is_active!)}
                            />
                            <span
                              className={cn(
                                "text-xs font-medium",
                                rule.is_active ? "text-primary" : "text-zinc-500"
                              )}
                            >
                              {rule.is_active ? "Active" : "Paused"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right pr-5 py-3">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-zinc-600 hover:text-zinc-900"
                              onClick={() => handleEdit(rule)}
                              title="Edit rule"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-orange-600 hover:text-red-700 hover:bg-red-50"
                              onClick={() => handleDelete(rule.id!)}
                              title="Delete rule"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        {/* TAB 3: PROVINCIAL RISK ZONES (Full-Width Map + Rankings) */}
        <TabsContent value="risk-zones" className="m-0 p-4 sm:p-5 max-w-[1600px] w-full mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left Provincial Risk Rankings */}
            <div className="lg:col-span-3 bg-white rounded-lg border border-zinc-300 shadow-2xs flex flex-col overflow-hidden h-72 lg:h-[calc(100vh-11.5rem)] lg:min-h-[580px]">
              <div className="p-3.5 border-b border-zinc-200 bg-zinc-50/70 flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-semibold text-zinc-900">Provincial Risk Ranking</h2>
                  <p className="text-[11px] text-zinc-500">Sorted by composite score</p>
                </div>
                <Dialog>
                  <DialogTrigger
                    render={
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-[11px] border-zinc-300 bg-white"
                      >
                        <Info className="h-3 w-3 mr-1 text-primary" />
                        Method
                      </Button>
                    }
                  />
                  <DialogContent className="sm:max-w-[480px] bg-white border-zinc-300 p-0 overflow-hidden">
                    <DialogHeader className="px-6 py-4 bg-zinc-50 border-b border-zinc-200">
                      <DialogTitle className="flex items-center gap-2 text-base font-heading font-bold">
                        <ShieldAlert className="h-4 w-4 text-orange-600" />
                        Risk Assessment Methodology
                      </DialogTitle>
                      <DialogDescription className="text-xs text-zinc-500">
                        Composite provincial wildfire risk scoring
                      </DialogDescription>
                    </DialogHeader>
                    <div className="p-6 space-y-3 text-xs text-zinc-600 leading-relaxed">
                      <p>
                        Provincial risk scores combine active NASA FIRMS fire counts, Fire Radiative
                        Power (FRP), and seasonal dry-fuel vulnerability across Zimbabwe&apos;s 10
                        provinces.
                      </p>
                      <p>
                        Use these rankings alongside Environmental Management Agency (EMA) and Civil
                        Protection Unit field advisories.
                      </p>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>

              <div className="p-2.5 border-b border-zinc-200 grid grid-cols-3 gap-1 bg-white">
                {(
                  [
                    { id: "osm", label: "Streets" },
                    { id: "satellite", label: "Satellite" },
                    { id: "hybrid", label: "Hybrid" },
                  ] as const
                ).map((b) => (
                  <Button
                    key={b.id}
                    type="button"
                    size="sm"
                    variant={mapBasemap === b.id ? "default" : "outline"}
                    onClick={() => setMapBasemap(b.id)}
                    className={cn(
                      "h-7 text-[11px] font-medium px-2",
                      mapBasemap === b.id
                        ? "bg-primary text-white hover:bg-primary/90"
                        : "border-zinc-300 bg-white text-zinc-700"
                    )}
                  >
                    {b.label}
                  </Button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 custom-scrollbar">
                {riskZones.map((zone) => {
                  const isSelected = activeZone?.name === zone.name
                  return (
                    <button
                      key={zone.name}
                      type="button"
                      onClick={() => setActiveZone(zone)}
                      className={cn(
                        "w-full text-left px-3.5 py-3 transition-colors space-y-1.5",
                        isSelected ? "bg-primary/10" : "hover:bg-zinc-50"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "text-xs font-semibold truncate",
                            isSelected ? "text-primary" : "text-zinc-900"
                          )}
                        >
                          {zone.name}
                        </span>
                        <span
                          className={cn(
                            "text-xs font-bold tabular-nums",
                            zone.riskScore > 80
                              ? "text-red-700"
                              : zone.riskScore >= 50
                              ? "text-orange-700"
                              : "text-primary"
                          )}
                        >
                          {zone.riskScore}/100
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-zinc-200 rounded-full overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            zone.riskScore > 80 ? "bg-red-600" : "bg-orange-500"
                          )}
                          style={{ width: `${zone.riskScore}%` }}
                        />
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Right Full-Size Risk Map */}
            <div className="lg:col-span-9 relative rounded-lg border border-zinc-300 shadow-2xs overflow-hidden bg-white h-[460px] lg:h-[calc(100vh-11.5rem)] lg:min-h-[580px]">
              <FireMap
                style={mapBasemap}
                zoom={6}
                className="h-full w-full"
                activeLayers={{
                  provinces: true,
                  districts: true,
                  fires: true,
                }}
                riskZones={riskZones}
                layerOpacities={{
                  provinces: 0.85,
                  districts: 0.6,
                  fires: 0.9,
                }}
              />

              {/* Top-left summary pill inside map */}
              <div className="absolute top-3 left-3 z-20 bg-white/95 border border-zinc-300 rounded-md px-3.5 py-2 shadow-sm flex flex-wrap items-center gap-3 text-xs">
                <span className="font-semibold text-zinc-900">
                  {riskZones.length} Provinces Assessed
                </span>
                <span className="text-zinc-300">|</span>
                <span className="text-orange-700 font-medium">
                  {highRiskProvincesCount} elevated risk (&ge; 60)
                </span>
              </div>

              {/* Selected Province Card inside map */}
              {activeZone && (
                <div className="absolute top-3 right-3 z-20 w-72 bg-white border border-zinc-300 rounded-lg shadow-md overflow-hidden">
                  <div className="px-3.5 py-2 bg-primary text-white flex items-center justify-between">
                    <span className="text-xs font-semibold truncate">{activeZone.name}</span>
                    <button
                      type="button"
                      onClick={() => setActiveZone(null)}
                      className="text-white/80 hover:text-white"
                      aria-label="Close province details"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="p-3.5 space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Composite Risk</span>
                        <span className="text-sm font-bold text-orange-700 tabular-nums">
                          {activeZone.riskScore} / 100
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Threat Level</span>
                        <span className="font-semibold text-zinc-900">
                          {activeZone.threatLevel || "Monitored"}
                        </span>
                      </div>
                    </div>

                    {activeZone.populationAtRisk && (
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Population Exposure</span>
                        <span className="font-semibold text-zinc-900">
                          {activeZone.populationAtRisk}
                        </span>
                      </div>
                    )}

                    {(activeZone.factors || []).length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[11px] text-zinc-500 block">Contributing Factors</span>
                        <div className="flex flex-wrap gap-1">
                          {activeZone.factors.map((f: string) => (
                            <Badge
                              key={f}
                              variant="outline"
                              className="text-[11px] font-normal bg-zinc-50 border-zinc-200 text-zinc-700"
                            >
                              {f}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    <Separator />

                    <Button
                      size="sm"
                      onClick={handleExportRiskReport}
                      disabled={isExporting}
                      className="w-full h-8 bg-primary hover:bg-primary/90 text-white text-xs font-semibold"
                    >
                      <Download className="mr-1.5 h-3.5 w-3.5" />
                      {isExporting ? "Exporting…" : "Export Provincial PDF"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
