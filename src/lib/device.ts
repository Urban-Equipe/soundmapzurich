export type RecordingDevice = {
  browser: string | null;
  os: string | null;
  micLabel: string | null;
  sampleRate: number | null;
};

export function parseUserAgent(ua: string): { browser: string | null; os: string | null } {
  let os: string | null = null;
  if (/iPhone|iPad|iPod/.test(ua)) {
    os = "iOS";
  } else if (/Android/.test(ua)) {
    os = "Android";
  } else if (/Mac OS X|Macintosh/.test(ua)) {
    os = "macOS";
  } else if (/Windows/.test(ua)) {
    os = "Windows";
  } else if (/CrOS/.test(ua)) {
    os = "ChromeOS";
  } else if (/Linux/.test(ua)) {
    os = "Linux";
  }

  let browser: string | null = null;
  if (/Edg\//.test(ua)) {
    browser = "Edge";
  } else if (/OPR\//.test(ua)) {
    browser = "Opera";
  } else if (/Firefox\/|FxiOS\//.test(ua)) {
    browser = "Firefox";
  } else if (/Chrome\/|CriOS\//.test(ua)) {
    browser = "Chrome";
  } else if (/Safari\//.test(ua)) {
    browser = "Safari";
  }

  return { browser, os };
}

export function describeDevice(device: RecordingDevice): string | null {
  const platform =
    device.browser && device.os
      ? `${device.browser} on ${device.os}`
      : (device.browser ?? device.os);
  const rate = device.sampleRate ? `${(device.sampleRate / 1000).toFixed(1).replace(/\.0$/, "")} kHz` : null;
  const parts = [platform, device.micLabel, rate].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}
