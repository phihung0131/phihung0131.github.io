import { secureHeaders } from 'hono/secure-headers';

const NONE = ["'none'"];
const SELF = ["'self'"];

const shared = {
  // Handlers that serve files set a stricter policy of their own.
  overwrite: false,
  strictTransportSecurity: 'max-age=31536000; includeSubDomains',
  xFrameOptions: 'DENY',
};

export const apiHeaders = secureHeaders({
  ...shared,
  referrerPolicy: 'no-referrer',
  contentSecurityPolicy: { defaultSrc: NONE, frameAncestors: NONE },
});

export const adminPageHeaders = secureHeaders({
  ...shared,
  // With no-referrer, some browsers send `Origin: null` on writes, which the API refuses.
  referrerPolicy: 'same-origin',
  contentSecurityPolicy: {
    defaultSrc: SELF,
    baseUri: NONE,
    connectSrc: SELF,
    fontSrc: [...SELF, 'data:'],
    formAction: SELF,
    frameAncestors: NONE,
    imgSrc: [...SELF, 'data:', 'blob:'],
    objectSrc: NONE,
    scriptSrc: SELF,
    // The editor sets inline styles.
    styleSrc: [...SELF, "'unsafe-inline'"],
  },
  permissionsPolicy: { camera: [], geolocation: [], microphone: [], payment: [], usb: [] },
});
