import { APP_NAME } from "../config";

/** The version of the Terms and Privacy Policy shown to people. It is sent with every sign-up and the
 *  server records it. Change it, and TERMS_VERSION in the backend settings, to the same value whenever
 *  either document changes. */
export const LEGAL_VERSION = "2026-10-27";
export const LEGAL_UPDATED = "27 October 2026";

/** How this page's version compares with the one the server currently requires. Versions are ISO dates,
 *  so plain string comparison orders them.
 *    "same"        all good
 *    "page_old"    the server is ahead: this page is out of date, reloading fixes it
 *    "server_old"  the server is behind: an update is still rolling out, reloading would not help
 *    "unknown"     no usable answer, so don't block anyone: the server still checks at sign-up */
export function compareLegalVersion(serverVersion) {
  if (typeof serverVersion !== "string" || !serverVersion) return "unknown";
  if (serverVersion === LEGAL_VERSION) return "same";
  return serverVersion > LEGAL_VERSION ? "page_old" : "server_old";
}

/** Who "we" are in the legal pages. Set these in the frontend environment (see .env.example). Anything
 *  left empty is simply not shown, so the pages never display made-up details. */
export const COMPANY = {
  name: import.meta.env.VITE_COMPANY_NAME || APP_NAME,
  email: import.meta.env.VITE_SUPPORT_EMAIL || "",
  address: import.meta.env.VITE_COMPANY_ADDRESS || "",
  dpcRegistration: import.meta.env.VITE_DPC_REGISTRATION || "",
};
