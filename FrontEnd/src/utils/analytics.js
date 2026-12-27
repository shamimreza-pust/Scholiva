const CONSENT_KEY = "scholiva_analytics_consent";
const CLARITY_ID = import.meta.env.VITE_CLARITY_ID || "";

/** Analytics is opt-in and only available when a Clarity project id is configured. */
export const analyticsEnabled = Boolean(CLARITY_ID);

export const getAnalyticsConsent = () => {
  try {
    return localStorage.getItem(CONSENT_KEY);
  } catch {
    return null;
  }
};

export const setAnalyticsConsent = (value) => {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Storage can be unavailable in private mode; consent simply won't persist.
  }
};

let loaded = false;

/**
 * Microsoft Clarity is only loaded after the visitor explicitly opts in.
 * Sensitive screens (quiz, messages, auth, settings) are additionally marked
 * with data-clarity-mask="true" in their JSX.
 */
export const loadAnalytics = () => {
  if (loaded || !CLARITY_ID) return;
  if (getAnalyticsConsent() !== "granted") return;
  loaded = true;
  (function (c, l, a, r, i, t, y) {
    c[a] =
      c[a] ||
      function () {
        (c[a].q = c[a].q || []).push(arguments);
      };
    t = l.createElement(r);
    t.async = 1;
    t.src = "https://www.clarity.ms/tag/" + i;
    y = l.getElementsByTagName(r)[0];
    y.parentNode.insertBefore(t, y);
  })(window, document, "clarity", "script", CLARITY_ID);
};
