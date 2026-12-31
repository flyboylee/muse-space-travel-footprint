// Quick-pick reference cities for adding a footprint. These are suggestions
// only — a city becomes the user's record when they tap it. Coordinates are
// city-level, which is all a globe marker needs.

export interface CitySuggestion {
  name: string;
  region: string;
  lat: number;
  lng: number;
  timezone: string;
}

const CN = "Asia/Shanghai";

export const CITY_SUGGESTIONS: CitySuggestion[] = [
  { name: "北京", region: "中國 · 北京", lat: 39.9042, lng: 116.4074, timezone: CN },
  { name: "上海", region: "中國 · 上海", lat: 31.2304, lng: 121.4737, timezone: CN },
  { name: "廣州", region: "中國 · 廣東", lat: 23.1291, lng: 113.2644, timezone: CN },
  { name: "深圳", region: "中國 · 廣東", lat: 22.5431, lng: 114.0579, timezone: CN },
  { name: "重慶", region: "中國 · 重慶", lat: 29.563, lng: 106.5516, timezone: CN },
  { name: "西安", region: "中國 · 陝西", lat: 34.3416, lng: 108.9398, timezone: CN },
  { name: "拉薩", region: "中國 · 西藏", lat: 29.6525, lng: 91.1721, timezone: CN },
  { name: "烏魯木齊", region: "中國 · 新疆", lat: 43.8256, lng: 87.6168, timezone: CN },
  { name: "哈爾濱", region: "中國 · 黑龍江", lat: 45.8038, lng: 126.535, timezone: CN },
  { name: "昆明", region: "中國 · 雲南", lat: 25.0389, lng: 102.7183, timezone: CN },
  { name: "四姑娘山", region: "中國 · 四川", lat: 31.105, lng: 102.905, timezone: CN },
  { name: "青島", region: "中國 · 山東", lat: 36.0671, lng: 120.3826, timezone: CN },
  { name: "廈門", region: "中國 · 福建", lat: 24.4798, lng: 118.0894, timezone: CN },
  { name: "長沙", region: "中國 · 湖南", lat: 28.2282, lng: 112.9388, timezone: CN },
  { name: "鄭州", region: "中國 · 河南", lat: 34.7466, lng: 113.6254, timezone: CN },
  { name: "大連", region: "中國 · 遼寧", lat: 38.914, lng: 121.6147, timezone: CN },
  { name: "三亞", region: "中國 · 海南", lat: 18.2528, lng: 109.512, timezone: CN },
  { name: "香港", region: "中國 · 香港", lat: 22.3193, lng: 114.1694, timezone: "Asia/Hong_Kong" },
  { name: "台北", region: "中國 · 台灣", lat: 25.033, lng: 121.5654, timezone: "Asia/Taipei" },
  { name: "開普敦", region: "南非", lat: -33.9249, lng: 18.4241, timezone: "Africa/Johannesburg" },
  { name: "開羅", region: "埃及", lat: 30.0444, lng: 31.2357, timezone: "Africa/Cairo" },
  { name: "內羅畢", region: "肯尼亞", lat: -1.2921, lng: 36.8219, timezone: "Africa/Nairobi" },
  { name: "巴黎", region: "法國", lat: 48.8566, lng: 2.3522, timezone: "Europe/Paris" },
  { name: "倫敦", region: "英國", lat: 51.5074, lng: -0.1278, timezone: "Europe/London" },
  { name: "羅馬", region: "意大利", lat: 41.9028, lng: 12.4964, timezone: "Europe/Rome" },
  { name: "柏林", region: "德國", lat: 52.52, lng: 13.405, timezone: "Europe/Berlin" },
  { name: "布拉格", region: "捷克", lat: 50.0755, lng: 14.4378, timezone: "Europe/Prague" },
  { name: "布達佩斯", region: "匈牙利", lat: 47.4979, lng: 19.0402, timezone: "Europe/Budapest" },
  { name: "雅典", region: "希臘", lat: 37.9838, lng: 23.7275, timezone: "Europe/Athens" },
  { name: "莫斯科", region: "俄羅斯", lat: 55.7558, lng: 37.6173, timezone: "Europe/Moscow" },
  { name: "迪拜", region: "阿聯酋", lat: 25.2048, lng: 55.2708, timezone: "Asia/Dubai" },
  { name: "曼谷", region: "泰國", lat: 13.7563, lng: 100.5018, timezone: "Asia/Bangkok" },
  { name: "新加坡", region: "新加坡", lat: 1.3521, lng: 103.8198, timezone: "Asia/Singapore" },
  { name: "東京", region: "日本", lat: 35.6762, lng: 139.6503, timezone: "Asia/Tokyo" },
  { name: "首爾", region: "韓國", lat: 37.5665, lng: 126.978, timezone: "Asia/Seoul" },
  { name: "悉尼", region: "澳大利亞", lat: -33.8688, lng: 151.2093, timezone: "Australia/Sydney" },
  { name: "紐約", region: "美國", lat: 40.7128, lng: -74.006, timezone: "America/New_York" },
  { name: "洛杉磯", region: "美國", lat: 34.0522, lng: -118.2437, timezone: "America/Los_Angeles" },
  { name: "多倫多", region: "加拿大", lat: 43.6532, lng: -79.3832, timezone: "America/Toronto" },
  { name: "里約熱內盧", region: "巴西", lat: -22.9068, lng: -43.1729, timezone: "America/Sao_Paulo" },
];

export const TIMEZONE_OPTIONS: { value: string; label: string }[] = [
  { value: "Asia/Shanghai", label: "北京時間 (UTC+8)" },
  { value: "Asia/Hong_Kong", label: "香港 (UTC+8)" },
  { value: "Asia/Taipei", label: "台北 (UTC+8)" },
  { value: "Asia/Tokyo", label: "東京 (UTC+9)" },
  { value: "Asia/Seoul", label: "首爾 (UTC+9)" },
  { value: "Asia/Singapore", label: "新加坡 (UTC+8)" },
  { value: "Asia/Bangkok", label: "曼谷 (UTC+7)" },
  { value: "Asia/Dubai", label: "迪拜 (UTC+4)" },
  { value: "Europe/Istanbul", label: "伊斯坦布爾 (UTC+3)" },
  { value: "Europe/Moscow", label: "莫斯科 (UTC+3)" },
  { value: "Africa/Johannesburg", label: "約翰內斯堡 (UTC+2)" },
  { value: "Africa/Cairo", label: "開羅 (UTC+2)" },
  { value: "Africa/Nairobi", label: "內羅畢 (UTC+3)" },
  { value: "Europe/Paris", label: "巴黎 (UTC+1/+2)" },
  { value: "Europe/Berlin", label: "柏林 (UTC+1/+2)" },
  { value: "Europe/Madrid", label: "馬德里 (UTC+1/+2)" },
  { value: "Europe/Lisbon", label: "里斯本 (UTC+0/+1)" },
  { value: "Europe/London", label: "倫敦 (UTC+0/+1)" },
  { value: "Australia/Sydney", label: "悉尼 (UTC+10/+11)" },
  { value: "America/New_York", label: "紐約 (UTC-5/-4)" },
  { value: "America/Los_Angeles", label: "洛杉磯 (UTC-8/-7)" },
  { value: "UTC", label: "UTC" },
];
