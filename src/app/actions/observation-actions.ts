'use server'

import { createClient } from '@supabase/supabase-js'
import fs from 'fs'
import path from 'path'
import * as turf from '@turf/turf'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

const createSupabaseClient = () => createClient(supabaseUrl, supabaseServiceKey)

let cachedAdminData: { provinces: any; districts: any } | null = null

function getAdminBoundaries() {
  if (cachedAdminData) return cachedAdminData
  try {
    const dataPath = path.join(process.cwd(), 'public', 'data')
    const provinces = JSON.parse(fs.readFileSync(path.join(dataPath, 'provinces.json'), 'utf8'))
    const districts = JSON.parse(fs.readFileSync(path.join(dataPath, 'districts.json'), 'utf8'))
    cachedAdminData = { provinces, districts }
    return cachedAdminData
  } catch (err) {
    console.error('Failed to load admin boundaries:', err)
    return null
  }
}

function extractCoordinates(d: any): { lat: number | null; lng: number | null } {
  const rawLat = d.latitude ?? d.lat ?? d.metadata?.latitude ?? d.metadata?.lat
  const rawLng = d.longitude ?? d.lon ?? d.lng ?? d.metadata?.longitude ?? d.metadata?.lon
  if (rawLat !== undefined && rawLng !== undefined && !isNaN(Number(rawLat)) && !isNaN(Number(rawLng))) {
    return { lat: Number(rawLat), lng: Number(rawLng) }
  }

  // GeoJSON Point
  if (d.geom && typeof d.geom === 'object' && Array.isArray(d.geom.coordinates) && d.geom.coordinates.length >= 2) {
    return { lng: Number(d.geom.coordinates[0]), lat: Number(d.geom.coordinates[1]) }
  }

  if (typeof d.geom === 'string') {
    // WKT POINT(lng lat)
    const wktMatch = d.geom.match(/POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/i)
    if (wktMatch) {
      return { lng: Number(wktMatch[1]), lat: Number(wktMatch[2]) }
    }
    // PostGIS EWKB hex Point
    if (d.geom.length >= 42 && /^[0-9a-fA-F]+$/.test(d.geom)) {
      try {
        const hex = d.geom
        const littleEndian = hex.slice(0, 2) === '01'
        const typeHex = hex.slice(2, 10).toLowerCase()
        const hasSrid = littleEndian ? typeHex === '01000020' : typeHex === '20000001'
        const offset = hasSrid ? 18 : 10
        const readDouble = (start: number) => {
          const buf = Buffer.from(hex.slice(start, start + 16), 'hex')
          return littleEndian ? buf.readDoubleLE(0) : buf.readDoubleBE(0)
        }
        const lng = readDouble(offset)
        const lat = readDouble(offset + 16)
        if (!isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
          return { lat, lng }
        }
      } catch {
        // ignore
      }
    }
  }

  return { lat: null, lng: null }
}

function toTitleCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bUmp\b/g, 'UMP')
}

function resolveSensorLabel(d: any): string {
  const raw =
    d.sensor ||
    d.instrument ||
    d.satellite ||
    d.metadata?.instrument ||
    d.metadata?.satellite ||
    d.metadata?.sensor

  if (raw) {
    const s = String(raw).trim()
    if (/^VIIRS_NOAA20$/i.test(s)) return 'VIIRS NOAA-20'
    if (/^VIIRS_NOAA21$/i.test(s)) return 'VIIRS NOAA-21'
    if (/^VIIRS_SNPP$/i.test(s)) return 'VIIRS S-NPP'
    if (/^MODIS/i.test(s)) return 'MODIS (1 km)'
    return s.replace(/_/g, ' ')
  }

  const firmsId = String(d.firms_id || '').toUpperCase()
  if (firmsId.includes('NOAA20')) return 'VIIRS NOAA-20'
  if (firmsId.includes('NOAA21')) return 'VIIRS NOAA-21'
  if (firmsId.includes('SNPP') || firmsId.includes('VIIRS')) return 'VIIRS S-NPP'
  if (firmsId.includes('MODIS') || firmsId.includes('TERRA') || firmsId.includes('AQUA')) {
    return 'MODIS (1 km)'
  }

  const src = String(d.source_type || '').trim()
  if (!src || ['real-time', 'realtime', 'nrt', 'live'].includes(src.toLowerCase())) {
    return 'VIIRS / MODIS'
  }
  return src
}

export interface ObservationFilter {
  province?: string
  district?: string
  year?: string
  search?: string
  limit?: number
}

export async function getObservations(filters: ObservationFilter) {
  const supabase = createSupabaseClient()
  const targetLimit = filters.limit || 100
  const fetchLimit = Math.min(600, targetLimit * 3)

  let query = supabase
    .from('fire_observations')
    .select('*')
    .order('observation_time', { ascending: false })
    .limit(fetchLimit)

  if (filters.year && filters.year !== 'all') {
    query = query.gte('observation_time', `${filters.year}-01-01T00:00:00Z`)
    query = query.lte('observation_time', `${filters.year}-12-31T23:59:59Z`)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching observations:', error)
    return { data: [], error: error.message }
  }

  const boundaries = getAdminBoundaries()
  const enriched: any[] = []

  for (const row of data || []) {
    const { lat, lng } = extractCoordinates(row)
    let province: string | null = row.province
    let district: string | null = row.district

    const needsProvince =
      !province ||
      ['unknown', 'unassigned', 'null', ''].includes(String(province).trim().toLowerCase())
    const needsDistrict =
      !district ||
      ['unknown', 'unassigned', 'null', ''].includes(String(district).trim().toLowerCase())

    let insideZimbabwe = !needsProvince

    if ((needsProvince || needsDistrict) && lat !== null && lng !== null && boundaries) {
      const pt = turf.point([lng, lat])
      if (needsProvince && boundaries.provinces?.features) {
        for (const f of boundaries.provinces.features) {
          try {
            if (turf.booleanPointInPolygon(pt, f)) {
              const rawProv = f.properties?.province_n || f.properties?.NAME_1
              if (rawProv) {
                province = toTitleCase(String(rawProv))
                insideZimbabwe = true
              }
              break
            }
          } catch {
            // ignore
          }
        }
      }
      if (insideZimbabwe && needsDistrict && boundaries.districts?.features) {
        for (const f of boundaries.districts.features) {
          try {
            if (turf.booleanPointInPolygon(pt, f)) {
              const rawDist = f.properties?.district_n || f.properties?.NAME_2
              if (rawDist) district = toTitleCase(String(rawDist))
              break
            }
          } catch {
            // ignore
          }
        }
      }
    }

    // Clip cross-border FIRMS bounding-box detections outside Zimbabwe
    if (!insideZimbabwe) continue

    const cleanProvince = province ? toTitleCase(String(province)) : 'Zimbabwe'
    const cleanDistrict = district && !needsDistrict ? toTitleCase(String(district)) : (district || '—')
    const cleanSensor = resolveSensorLabel(row)

    // Apply province, district, and search filters on enriched fields
    if (filters.province && filters.province !== 'all') {
      const kw = filters.province.trim().toLowerCase()
      if (!cleanProvince.toLowerCase().includes(kw)) continue
    }
    if (filters.district && filters.district !== 'all') {
      const kw = filters.district.trim().toLowerCase()
      if (!cleanDistrict.toLowerCase().includes(kw)) continue
    }
    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase()
      const hit =
        String(row.id || '').toLowerCase().includes(q) ||
        String(row.firms_id || '').toLowerCase().includes(q) ||
        cleanProvince.toLowerCase().includes(q) ||
        cleanDistrict.toLowerCase().includes(q) ||
        cleanSensor.toLowerCase().includes(q)
      if (!hit) continue
    }

    enriched.push({
      ...row,
      latitude: lat,
      longitude: lng,
      province: cleanProvince,
      district: cleanDistrict,
      source_type: cleanSensor,
    })

    if (enriched.length >= targetLimit) break
  }

  return { data: enriched, error: null }
}

export async function getAggregateStats(filters: ObservationFilter) {
  const supabase = createSupabaseClient()
  
  let query = supabase
    .from('fire_observations')
    .select('brightness, frp')

  if (filters.province && filters.province !== 'all') {
    const provinceKeyword = filters.province.trim().split(' ').pop() || filters.province;
    query = query.ilike('province', `%${provinceKeyword}%`)
  }

  if (filters.year && filters.year !== 'all') {
    query = query.gte('observation_time', `${filters.year}-01-01T00:00:00Z`)
    query = query.lte('observation_time', `${filters.year}-12-31T23:59:59Z`)
  }

  const { data, error } = await query

  if (error) return { stats: null, error: error.message }

  const count = data?.length || 0
  const avgBrightness = count > 0 ? data!.reduce((acc, curr) => acc + (curr.brightness || 0), 0) / count : 0
  const peakBrightness = count > 0 ? Math.max(...data!.map(d => d.brightness || 0)) : 0
  const totalFrp = data!.reduce((acc, curr) => acc + (curr.frp || 0), 0)

  // Heuristic: Estimate area based on 375m or 1km resolution 
  // (Simplified: count * 0.14 for VIIRS 375m pixels ~ 14ha per pixel)
  const estimatedArea = count * 14.06 

  return {
    stats: {
      count,
      avgBrightness: avgBrightness,
      peakBrightness: peakBrightness,
      totalFrp: totalFrp,
      estimatedArea: Math.round(estimatedArea)
    },
    error: null
  }
}

export async function getProvinceRiskData() {
  const supabase = createSupabaseClient()
  
  try {
    const provinces = [
      "Mashonaland West", "Matabeleland North", "Midlands", "Mashonaland Central",
      "Mashonaland East", "Manicaland", "Masvingo", "Matabeleland South", 
      "Bulawayo", "Harare"
    ]

    const provinceMetadata: Record<string, { weight: number, lat: number, lng: number }> = {
      "Matabeleland South": { weight: 60, lat: -21.0, lng: 29.0 },
      "Matabeleland North": { weight: 55, lat: -18.5, lng: 27.0 },
      "Manicaland": { weight: 50, lat: -19.0, lng: 32.5 },
      "Mashonaland West": { weight: 45, lat: -17.5, lng: 30.0 },
      "Masvingo": { weight: 45, lat: -20.5, lng: 31.0 },
      "Midlands": { weight: 40, lat: -19.2, lng: 29.8 },
      "Mashonaland Central": { weight: 35, lat: -16.5, lng: 31.0 },
      "Mashonaland East": { weight: 30, lat: -18.2, lng: 31.8 },
      "Harare": { weight: 15, lat: -17.8, lng: 31.0 },
      "Bulawayo": { weight: 10, lat: -20.1, lng: 28.6 }
    }

    const riskData = await Promise.all(provinces.map(async (prov) => {
      const sevenDaysAgo = new Date()
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

      const { count, error } = await supabase
        .from('fire_observations')
        .select('*', { count: 'exact', head: true })
        .eq('province', prov)
        .gte('observation_time', sevenDaysAgo.toISOString())

      if (error) throw error

      // 1. Current Activity Factor (Exponential scaling for urgency)
      const activityScore = Math.min((count || 0) * 8, 70) 
      
      // 2. Baseline Vulnerability (Constant regional risk)
      const meta = provinceMetadata[prov] || { weight: 20, lat: -19, lng: 30 }
      const baseline = meta.weight
      
      // 3. Environmental Stress (Simulated based on Q2 2026 forecast)
      // High stress in Matabeleland and Midlands during this season
      const envStress = ["Matabeleland North", "Matabeleland South", "Midlands"].includes(prov) ? 15 : 5

      const rawScore = baseline + activityScore + envStress
      const noise = Math.floor(Math.random() * 8)
      const finalScore = Math.min(Math.max(rawScore + noise, 5), 100)

      const threatLevel = finalScore > 85 ? "Critical" : finalScore > 65 ? "High" : finalScore > 40 ? "Elevated" : "Stable"
      
      return {
        name: prov,
        lat: meta.lat,
        lng: meta.lng,
        riskScore: finalScore,
        vulnerability: finalScore > 75 ? "High" : finalScore > 40 ? "Medium" : "Low",
        factors: finalScore > 60 
          ? ["Biomass Accumulation", "High Thermal Anomaly", "Moisture Deficit"] 
          : ["Stable Conditions", "Low Detection Frequency"],
        populationAtRisk: finalScore > 80 ? "450k+" : finalScore > 50 ? "120k+" : "Minimal",
        threatLevel
      }
    }))

    return { data: riskData.sort((a, b) => b.riskScore - a.riskScore) }
  } catch (error) {
    console.error('Error calculating risk data:', error)
    return { error: 'Failed to calculate risk data', data: [] }
  }
}
