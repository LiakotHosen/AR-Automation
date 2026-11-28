export interface PlatformConfig {
  brandName: string;
  tagline: string;
  supportWhatsApp: string; // international format without + for wa.me
  supportWhatsAppDisplay: string;
  supportFacebookUrl: string;
  supportEmail: string;
  plans: {
    basic: { name: string; price: number; tokens: number; pricePerVideo: string };
    pro: { name: string; price: number; tokens: number; pricePerVideo: string; popular?: boolean };
    ultra: { name: string; price: number; tokens: number; pricePerVideo: string };
  };
  announcement?: string;
  maintenanceMode: boolean;
}

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  brandName: "AR Automation",
  tagline: "Facebook & YouTube Autopilot Scheduling Suite",
  supportWhatsApp: "8801700000000", // Clean standard placeholder (Bangladesh format or admin configured)
  supportWhatsAppDisplay: "+880 1700-000000",
  supportFacebookUrl: "https://facebook.com/ARAutomationOfficial",
  supportEmail: "support@arautomation.live",
  plans: {
    basic: {
      name: "Basic",
      price: 5,
      tokens: 800,
      pricePerVideo: "$0.0063",
    },
    pro: {
      name: "Pro",
      price: 10,
      tokens: 1700,
      pricePerVideo: "$0.0059",
      popular: true,
    },
    ultra: {
      name: "Ultra Pro",
      price: 20,
      tokens: 4000,
      pricePerVideo: "$0.0050",
    },
  },
  announcement: "",
  maintenanceMode: false,
};

const CONFIG_STORAGE_KEY = "ai_automation_platform_config";

export function getPlatformConfig(): PlatformConfig {
  if (typeof window === "undefined") return DEFAULT_PLATFORM_CONFIG;
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(DEFAULT_PLATFORM_CONFIG));
      return DEFAULT_PLATFORM_CONFIG;
    }
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_PLATFORM_CONFIG, ...parsed };
    if (merged.brandName === "AI Automation") {
      merged.brandName = DEFAULT_PLATFORM_CONFIG.brandName;
    }
    return merged;
  } catch {
    return DEFAULT_PLATFORM_CONFIG;
  }
}

export function savePlatformConfig(config: PlatformConfig): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new Event("platform_config_updated"));
  } catch (err) {
    console.error("Failed to save platform config", err);
  }
}
