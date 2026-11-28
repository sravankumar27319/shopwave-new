export const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:5000";

export const DEFAULT_THRESHOLDS = {
  http_req_failed: ["rate<0.01"],
  "http_req_duration{scenario:browse}": ["p(95)<500"],
  "http_req_duration{scenario:details}": ["p(95)<500"],
  "http_req_duration{scenario:search}": ["p(95)<700"],
};

export const PROFILE = __ENV.PROFILE || "ramp";

export function buildStages(profile) {
  switch (profile) {
    case "smoke":
      return {
        browseVus: 5,
        searchVus: 5,
        detailVus: 10,
        duration: "30s",
      };
    case "sustained":
      return {
        browseVus: 50,
        searchVus: 50,
        detailVus: 100,
        duration: "5m",
      };
    case "spike":
      return {
        browseVus: 100,
        searchVus: 75,
        detailVus: 150,
        duration: "2m",
      };
    case "ramp":
    default:
      return {
        browseVus: 50,
        searchVus: 50,
        detailVus: 100,
        duration: "3m",
      };
  }
}
