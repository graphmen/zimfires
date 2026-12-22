import { NextRequest, NextResponse } from "next/server"

const WMO_WEATHER_LABELS: Record<number, string> = {
  0: "Clear Sky",
  1: "Mainly Clear",
  2: "Partly Cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing Fog",
  51: "Light Drizzle",
  53: "Drizzle",
  55: "Dense Drizzle",
  61: "Light Rain",
  63: "Moderate Rain",
  65: "Heavy Rain",
  71: "Light Snow",
  80: "Rain Showers",
  81: "Moderate Showers",
  82: "Heavy Showers",
  95: "Thunderstorm",
  96: "Thunderstorm + Hail",
  99: "Severe Thunderstorm",
}

function compassDirection(deg: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]
  return dirs[Math.round(((deg % 360) / 45)) % 8]
}

function classifyFireWeather(tempC: number, rh: number, windKmh: number) {
  // Simple operational fire weather spread index (Temp + Low RH + Wind)
  let score = 0
  if (tempC >= 32) score += 35
  else if (tempC >= 27) score += 25
  else if (tempC >= 22) score += 15
  else score += 5

  if (rh <= 20) score += 40
  else if (rh <= 35) score += 30
  else if (rh <= 50) score += 18
  else score += 5

  if (windKmh >= 30) score += 25
  else if (windKmh >= 18) score += 18
  else if (windKmh >= 10) score += 10
  else score += 4

  const level =
    score >= 75 ? "Extreme" : score >= 55 ? "High" : score >= 35 ? "Moderate" : "Low"
  return { score: Math.min(100, score), level }
}

function classifyAQI(aqi: number) {
  if (aqi <= 50) return { label: "Good", advisory: "Air quality is satisfactory with minimal smoke impact." }
  if (aqi <= 100) return { label: "Moderate", advisory: "Acceptable air quality; sensitive groups should monitor smoke." }
  if (aqi <= 150) return { label: "Sensitive", advisory: "Elevated particulate levels; sensitive groups should limit outdoor exertion." }
  if (aqi <= 200) return { label: "Unhealthy", advisory: "Smoke impact likely; reduce prolonged outdoor activity." }
  return { label: "Hazardous", advisory: "Heavy smoke / particulate load; remain indoors where possible." }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const lat = Number(searchParams.get("lat") || -17.8292)
  const lng = Number(searchParams.get("lng") || 31.0522)

  if (isNaN(lat) || isNaN(lng)) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 })
  }

  try {
    const weatherUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
      `&hourly=soil_moisture_0_to_7cm,vapour_pressure_deficit` +
      `&daily=sunrise,sunset,uv_index_max,precipitation_sum` +
      `&timezone=Africa%2FHarare&forecast_days=1`

    const aqiUrl =
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}` +
      `&current=us_aqi,pm2_5,pm10,carbon_monoxide,dust` +
      `&timezone=Africa%2FHarare`

    const [weatherRes, aqiRes] = await Promise.all([
      fetch(weatherUrl, { next: { revalidate: 300 } }),
      fetch(aqiUrl, { next: { revalidate: 300 } }),
    ])

    if (!weatherRes.ok) {
      throw new Error(`Weather upstream failed (${weatherRes.status})`)
    }

    const weatherData = await weatherRes.json()
    const aqiData = aqiRes.ok ? await aqiRes.json() : null

    const cur = weatherData.current || {}
    const daily = weatherData.daily || {}
    const hourly = weatherData.hourly || {}

    const tempC = Number(cur.temperature_2m ?? 0)
    const rh = Number(cur.relative_humidity_2m ?? 0)
    const windKmh = Number(cur.wind_speed_10m ?? 0)
    const windDeg = Number(cur.wind_direction_10m ?? 0)
    const weatherCode = Number(cur.weather_code ?? 0)

    const currentHourIdx = Math.min(
      Math.max(0, new Date().getHours()),
      (hourly.soil_moisture_0_to_7cm?.length || 1) - 1
    )
    const soilMoisture = hourly.soil_moisture_0_to_7cm?.[currentHourIdx] ?? null
    const vpd = hourly.vapour_pressure_deficit?.[currentHourIdx] ?? null

    const usAqi = aqiData?.current?.us_aqi ?? null
    const aqiInfo = usAqi !== null ? classifyAQI(Number(usAqi)) : null

    return NextResponse.json({
      lat,
      lng,
      updatedAt: cur.time || new Date().toISOString(),
      weather: {
        temperature: tempC,
        apparentTemperature: Number(cur.apparent_temperature ?? tempC),
        humidity: rh,
        windSpeed: windKmh,
        windGusts: Number(cur.wind_gusts_10m ?? windKmh),
        windDirectionDeg: windDeg,
        windDirection: compassDirection(windDeg),
        pressureHpa: Number(cur.surface_pressure ?? 0),
        cloudCover: Number(cur.cloud_cover ?? 0),
        precipitationMm: Number(cur.precipitation ?? 0),
        dailyRainMm: Number(daily.precipitation_sum?.[0] ?? 0),
        soilMoisture: soilMoisture !== null ? Number(soilMoisture) : null,
        vpdKpa: vpd !== null ? Number(vpd) : null,
        condition: WMO_WEATHER_LABELS[weatherCode] || "Clear",
        isDay: cur.is_day === 1,
        sunrise: daily.sunrise?.[0]?.slice(11, 16) || "05:30",
        sunset: daily.sunset?.[0]?.slice(11, 16) || "18:15",
        uvMax: daily.uv_index_max?.[0] ?? null,
      },
      fireWeather: classifyFireWeather(tempC, rh, windKmh),
      airQuality: {
        usAqi: usAqi !== null ? Math.round(Number(usAqi)) : null,
        label: aqiInfo?.label || "Unavailable",
        advisory: aqiInfo?.advisory || "Air quality telemetry currently unavailable.",
        pm25: aqiData?.current?.pm2_5 ?? null,
        pm10: aqiData?.current?.pm10 ?? null,
        co: aqiData?.current?.carbon_monoxide ?? null,
        dust: aqiData?.current?.dust ?? null,
      },
    })
  } catch (err: any) {
    console.error("[Climatology API]", err)
    return NextResponse.json(
      { error: err?.message || "Failed to fetch climatology data" },
      { status: 500 }
    )
  }
}
