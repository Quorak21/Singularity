import { SFX_MASTER_DEFAULT, SFX_SETTINGS_KEY } from "../data/sfx";

export interface AudioSettings {
  masterVolume: number;
  muted: boolean;
}

export interface SettingsStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

const DEFAULT_SETTINGS: AudioSettings = {
  masterVolume: SFX_MASTER_DEFAULT,
  muted: false,
};

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) {
    return SFX_MASTER_DEFAULT;
  }
  return Math.min(1, Math.max(0, value));
}

export function defaultAudioSettings(): AudioSettings {
  return { ...DEFAULT_SETTINGS };
}

export function parseAudioSettings(raw: string | null): AudioSettings {
  if (!raw) {
    return defaultAudioSettings();
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return defaultAudioSettings();
    }
    const record = parsed as { masterVolume?: unknown; muted?: unknown };
    return {
      masterVolume: clampVolume(
        typeof record.masterVolume === "number" ? record.masterVolume : SFX_MASTER_DEFAULT,
      ),
      muted: record.muted === true,
    };
  } catch {
    return defaultAudioSettings();
  }
}

export function memorySettingsStorage(initial: Record<string, string> = {}): SettingsStorage {
  const data = { ...initial };
  return {
    getItem(key: string): string | null {
      return data[key] ?? null;
    },
    setItem(key: string, value: string): void {
      data[key] = value;
    },
  };
}

export function browserSettingsStorage(): SettingsStorage | null {
  try {
    if (typeof localStorage === "undefined") {
      return null;
    }
    return localStorage;
  } catch {
    return null;
  }
}

export function loadAudioSettings(storage: SettingsStorage | null = browserSettingsStorage()): AudioSettings {
  if (!storage) {
    return defaultAudioSettings();
  }
  try {
    return parseAudioSettings(storage.getItem(SFX_SETTINGS_KEY));
  } catch {
    return defaultAudioSettings();
  }
}

export function saveAudioSettings(
  settings: AudioSettings,
  storage: SettingsStorage | null = browserSettingsStorage(),
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(
      SFX_SETTINGS_KEY,
      JSON.stringify({
        masterVolume: clampVolume(settings.masterVolume),
        muted: settings.muted === true,
      }),
    );
  } catch {
    // Quota ou stockage indisponible : le réglage reste en mémoire de session.
  }
}
