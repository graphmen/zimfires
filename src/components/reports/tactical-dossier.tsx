"use client"

import React from "react"
import { Page, Text, View, Document, StyleSheet } from "@react-pdf/renderer"

export interface TacticalDossierProps {
  data: {
    reportId: string
    date: string
    province: string
    district: string
    ward: string
    timeRange: string
    metrics: {
      hotspots: number
      avgIntensity: number
      peakFRP: number
      confidence: number
      burnedArea?: number
    }
    historical: {
      baselineAvg: number
      percentChange: number
      trend: "increasing" | "decreasing" | "stable"
    }
    sensors: {
      modis: number
      viirs: number
    }
    summary: string
    incidents: Array<{
      id: string
      lat: number
      lng: number
      frp: number
      confidence: string | number
      sensor: string
    }>
  }
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 42,
    paddingBottom: 56,
    paddingHorizontal: 42,
    backgroundColor: "#ffffff",
    fontFamily: "Helvetica",
    color: "#18181b",
  },
  header: {
    borderBottomWidth: 2,
    borderBottomColor: "#235823",
    paddingBottom: 12,
    marginBottom: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  agencyLabel: {
    fontSize: 8,
    color: "#235823",
    fontWeight: "bold",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 3,
  },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#09090b",
  },
  subtitle: {
    fontSize: 9,
    color: "#52525b",
    marginTop: 2,
  },
  metaBlock: {
    alignItems: "flex-end",
    fontSize: 8,
    color: "#52525b",
    gap: 2,
  },
  metaBold: {
    color: "#18181b",
    fontWeight: "bold",
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#235823",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    borderBottomWidth: 1,
    borderBottomColor: "#d4d4d8",
    paddingBottom: 4,
    marginBottom: 10,
  },
  gridRow: {
    flexDirection: "row",
    gap: 10,
  },
  card: {
    flex: 1,
    padding: 10,
    backgroundColor: "#fafafa",
    borderWidth: 1,
    borderColor: "#d4d4d8",
    borderRadius: 4,
  },
  blockCard: {
    padding: 10,
    backgroundColor: "#fafafa",
    borderWidth: 1,
    borderColor: "#d4d4d8",
    borderRadius: 4,
    marginBottom: 10,
  },
  cardLabel: {
    fontSize: 7.5,
    color: "#52525b",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  cardValue: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#09090b",
  },
  cardSub: {
    fontSize: 7.5,
    color: "#71717a",
    marginTop: 3,
  },
  bodyText: {
    fontSize: 9.5,
    lineHeight: 1.55,
    color: "#27272a",
    textAlign: "justify",
  },
  noticeBox: {
    padding: 10,
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fdba74",
    borderRadius: 4,
    marginTop: 6,
  },
  noticeTitle: {
    fontSize: 8.5,
    fontWeight: "bold",
    color: "#9a3412",
    marginBottom: 3,
    textTransform: "uppercase",
  },
  noticeText: {
    fontSize: 8.5,
    lineHeight: 1.45,
    color: "#7c2d12",
  },
  barTrack: {
    height: 6,
    backgroundColor: "#e4e4e7",
    borderRadius: 3,
    marginTop: 6,
    flexDirection: "row",
    overflow: "hidden",
  },
  table: {
    borderWidth: 1,
    borderColor: "#d4d4d8",
    borderRadius: 4,
    overflow: "hidden",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#235823",
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tableHeaderCell: {
    flex: 1,
    color: "#ffffff",
    fontSize: 7.5,
    fontWeight: "bold",
    textTransform: "uppercase",
  },
  tableRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#e4e4e7",
    paddingVertical: 5.5,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  tableRowAlt: {
    backgroundColor: "#fafafa",
  },
  tableCell: {
    flex: 1,
    fontSize: 8,
    color: "#27272a",
  },
  bulletItem: {
    fontSize: 9,
    lineHeight: 1.5,
    color: "#27272a",
    marginBottom: 5,
  },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 42,
    right: 42,
    borderTopWidth: 1,
    borderTopColor: "#d4d4d8",
    paddingTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#71717a",
  },
})

export const TacticalDossier = ({ data }: TacticalDossierProps) => {
  const hotspots = data?.metrics?.hotspots ?? 0
  const peakFRP = data?.metrics?.peakFRP ?? 0
  const viirsCount = data?.sensors?.viirs ?? 0
  const modisCount = data?.sensors?.modis ?? 0
  const totalSensorCount = Math.max(1, viirsCount + modisCount)
  const viirsPct = Math.round((viirsCount / totalSensorCount) * 100)
  const modisPct = 100 - viirsPct

  const posture =
    hotspots >= 50 || peakFRP >= 200
      ? {
          level: "Elevated Operational Attention",
          guidance:
            "Significant active fire activity detected. Coordinate with Environmental Management Agency (EMA) provincial officers, Civil Protection Unit (CPU), and forestry/park rangers for ground verification and containment readiness.",
        }
      : hotspots > 0
      ? {
          level: "Active Monitoring",
          guidance:
            "Localized thermal anomalies detected. Continue routine satellite overpass monitoring and verify high-FRP detections near protected areas, agricultural perimeters, and settlements.",
        }
      : {
          level: "Routine Surveillance",
          guidance:
            "No active thermal anomalies detected in the selected reporting window. Maintain preventative fireguard maintenance and seasonal readiness.",
        }

  return (
    <Document title={`ZimFireWatch-Report-${data?.reportId || "ZINGSA"}`}>
      {/* PAGE 1: Executive Fire Situation Report */}
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.agencyLabel}>
              Zimbabwe National Geospatial &amp; Space Agency (ZINGSA)
            </Text>
            <Text style={styles.title}>Wildfire Monitoring &amp; Situation Report</Text>
            <Text style={styles.subtitle}>
              ZimFireWatch v2.0 · National Near Real-Time Fire Detection Platform
            </Text>
          </View>
          <View style={styles.metaBlock}>
            <Text>
              Ref: <Text style={styles.metaBold}>{data?.reportId || "ZFW-REPORT"}</Text>
            </Text>
            <Text>Generated: {data?.date || new Date().toLocaleDateString()}</Text>
            <Text>Window: {data?.timeRange || "Current Period"}</Text>
          </View>
        </View>

        {/* 1. Geographic Scope */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. Geographic Scope &amp; Reporting Parameters</Text>
          <View style={styles.gridRow}>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Province</Text>
              <Text style={styles.cardValue}>{data?.province || "National (Zimbabwe)"}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>District</Text>
              <Text style={styles.cardValue}>{data?.district || "All Districts"}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Administrative Scope</Text>
              <Text style={styles.cardValue}>{data?.ward || "Consolidated"}</Text>
            </View>
          </View>
        </View>

        {/* 2. Key Fire Activity Indicators */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. Key Fire Activity Indicators</Text>
          <View style={styles.gridRow}>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Active Detections</Text>
              <Text style={styles.cardValue}>{hotspots.toLocaleString()}</Text>
              <Text style={styles.cardSub}>NASA FIRMS observations</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Peak Fire Power</Text>
              <Text style={styles.cardValue}>{peakFRP.toFixed(1)} MW</Text>
              <Text style={styles.cardSub}>Fire Radiative Power (FRP)</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Est. Burned Area</Text>
              <Text style={styles.cardValue}>
                {data?.metrics?.burnedArea !== undefined
                  ? `${Number(data.metrics.burnedArea).toLocaleString()} ha`
                  : "—"}
              </Text>
              <Text style={styles.cardSub}>Pixel footprint estimate</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Mean Confidence</Text>
              <Text style={styles.cardValue}>{data?.metrics?.confidence ?? 0}%</Text>
              <Text style={styles.cardSub}>Satellite classification</Text>
            </View>
          </View>
        </View>

        {/* 3. Analytical Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>3. Analytical Summary</Text>
          <Text style={styles.bodyText}>
            {data?.summary ||
              "This report summarizes active fire detections and burned area indicators derived from NASA FIRMS (VIIRS 375m and MODIS 1 km) satellite overpasses spatially filtered to Zimbabwe's national administrative boundaries."}
          </Text>
        </View>

        {/* 4. Sensor Portfolio */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>4. Satellite Sensor Portfolio</Text>
          <View style={styles.gridRow}>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>VIIRS (S-NPP / NOAA-20 / NOAA-21)</Text>
              <Text style={styles.cardValue}>
                {viirsCount.toLocaleString()} ({viirsPct}%)
              </Text>
              <Text style={styles.cardSub}>375m spatial resolution · High small-fire sensitivity</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>MODIS (Terra &amp; Aqua)</Text>
              <Text style={styles.cardValue}>
                {modisCount.toLocaleString()} ({modisPct}%)
              </Text>
              <Text style={styles.cardSub}>1 km spatial resolution · Multi-decadal continuity</Text>
            </View>
          </View>
          <View style={styles.barTrack}>
            <View style={{ width: `${viirsPct}%`, backgroundColor: "#235823" }} />
            <View style={{ width: `${modisPct}%`, backgroundColor: "#ea580c" }} />
          </View>
        </View>

        {/* 5. Methodology & Limitations */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>5. Data Sources, Methodology &amp; Limitations</Text>
          <Text style={styles.bodyText}>
            Active thermal anomalies are ingested from NASA&apos;s Fire Information for Resource
            Management System (FIRMS) and intersected with Zimbabwe&apos;s WGS 84 (EPSG:4326)
            administrative and protected area boundaries in PostgreSQL/PostGIS. Typical near
            real-time latency is approximately 3 hours from satellite overpass. Dense cloud cover,
            heavy smoke plumes, or closed forest canopy may obscure active fires.
          </Text>
          <View style={styles.noticeBox}>
            <Text style={styles.noticeTitle}>Operational Disclaimer</Text>
            <Text style={styles.noticeText}>
              ZINGSA provides geospatial monitoring and early warning information to support
              decision-making. For emergency fire suppression, contact the Civil Protection Unit
              (CPU) or the Environmental Management Agency (EMA Zimbabwe).
            </Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text>Zimbabwe National Geospatial &amp; Space Agency (ZINGSA)</Text>
          <Text>ZimFireWatch v2.0 · geospatial@zingsa.ac.zw</Text>
          <Text>Page 1 of 2</Text>
        </View>
      </Page>

      {/* PAGE 2: Detection Log & Operational Recommendations */}
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.agencyLabel}>ZimFireWatch v2.0 · Technical Annex</Text>
            <Text style={styles.title}>Fire Detection Register &amp; Guidance</Text>
            <Text style={styles.subtitle}>
              {data?.province || "National (Zimbabwe)"} · {data?.district || "All Districts"}
            </Text>
          </View>
          <View style={styles.metaBlock}>
            <Text>
              Ref: <Text style={styles.metaBold}>{data?.reportId || "ZFW-REPORT"}</Text>
            </Text>
            <Text>CRS: WGS 84 (EPSG:4326)</Text>
          </View>
        </View>

        {/* 6. Detection Register */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            6. Recorded Fire Detections (Top {Math.min(15, data?.incidents?.length || 0)})
          </Text>
          {!data?.incidents || data.incidents.length === 0 ? (
            <View style={styles.blockCard}>
              <Text style={styles.bodyText}>
                No individual fire detection coordinates were included in this report selection.
              </Text>
            </View>
          ) : (
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={{ ...styles.tableHeaderCell, flex: 1.4 }}>Detection ID</Text>
                <Text style={{ ...styles.tableHeaderCell, flex: 1.6 }}>Coordinates (Lat, Lng)</Text>
                <Text style={styles.tableHeaderCell}>FRP (MW)</Text>
                <Text style={{ ...styles.tableHeaderCell, flex: 1.3 }}>Sensor</Text>
                <Text style={{ ...styles.tableHeaderCell, textAlign: "right" }}>Confidence</Text>
              </View>
              {data.incidents.slice(0, 15).map((inc, i) => (
                <View
                  key={i}
                  style={i % 2 === 1 ? [styles.tableRow, styles.tableRowAlt] : styles.tableRow}
                >
                  <Text style={{ ...styles.tableCell, flex: 1.4, fontWeight: "bold" }}>
                    {inc?.id || `DET-${i + 1}`}
                  </Text>
                  <Text style={{ ...styles.tableCell, flex: 1.6 }}>
                    {Number(inc?.lat || 0).toFixed(4)}°, {Number(inc?.lng || 0).toFixed(4)}°
                  </Text>
                  <Text style={styles.tableCell}>{Number(inc?.frp ?? 0).toFixed(1)} MW</Text>
                  <Text style={{ ...styles.tableCell, flex: 1.3 }}>
                    {inc?.sensor || "VIIRS / MODIS"}
                  </Text>
                  <Text style={{ ...styles.tableCell, textAlign: "right" }}>
                    {String(inc?.confidence ?? "Nominal")}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* 7. Operational Posture & Recommendations */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>7. Operational Posture &amp; Recommendations</Text>
          <View style={styles.blockCard}>
            <Text style={styles.cardLabel}>Current Assessment Posture</Text>
            <Text style={[styles.cardValue, { fontSize: 12, marginBottom: 5 }]}>
              {posture.level}
            </Text>
            <Text style={styles.bodyText}>{posture.guidance}</Text>
          </View>

          <Text style={styles.bulletItem}>
            • Prioritize ground verification for detections with Fire Radiative Power (FRP) above 50
            MW or clustering near protected area boundaries.
          </Text>
          <Text style={styles.bulletItem}>
            • Cross-reference active hotspots with local wind speed, relative humidity, and
            vegetation dryness (NDVI) in the ZimFireWatch Map Explorer.
          </Text>
          <Text style={styles.bulletItem}>
            • Share verified fire coordinates with District Civil Protection Committees and EMA
            provincial officers for coordinated veld fire response.
          </Text>
        </View>

        <View style={styles.footer}>
          <Text>Zimbabwe National Geospatial &amp; Space Agency (ZINGSA)</Text>
          <Text>Source: NASA FIRMS (VIIRS &amp; MODIS) · ESA WorldCover</Text>
          <Text>Page 2 of 2</Text>
        </View>
      </Page>
    </Document>
  )
}
