declare module "*.css";

declare module "./mapHelpers.mjs" {
  export function mapsSearchUrl(place: {
    label: string;
    venue?: string;
    address?: string;
    locality?: string;
    region?: string;
    country?: string;
    lat?: number;
    lng?: number;
  }): string | null;
}
