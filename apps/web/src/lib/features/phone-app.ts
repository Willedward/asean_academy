type PhoneAppEnvironment = Record<string, string | undefined> & {
  ASEAN_ACADEMY_INSTALL_APP_ENABLED?: string;
  ASEAN_ACADEMY_WEB_PUSH_ENABLED?: string;
};

const on = (value?: string) => value?.trim().toLowerCase() === "true";

/** The service worker and the "Add to home screen" sheet. Off unless set to "true". */
export function installAppEnabled(environment: PhoneAppEnvironment = process.env): boolean {
  return on(environment.ASEAN_ACADEMY_INSTALL_APP_ENABLED);
}

/** The daily reminder card. The API has the same switch and also needs the VAPID keys; it says no if they are missing. */
export function webPushEnabled(environment: PhoneAppEnvironment = process.env): boolean {
  return on(environment.ASEAN_ACADEMY_WEB_PUSH_ENABLED);
}
