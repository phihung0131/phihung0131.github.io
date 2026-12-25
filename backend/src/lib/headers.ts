import type { Context } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import type { AppEnv } from '../env';

const NONE = ["'none'"];
const SELF = ["'self'"];

const shared = {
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
  referrerPolicy: 'same-origin',
  contentSecurityPolicy: {
    defaultSrc: SELF,
    baseUri: NONE,
    connectSrc: [...SELF, (c: Context<AppEnv>) => c.env.SITE_ORIGIN],
    fontSrc: [...SELF, 'data:'],
    formAction: SELF,
    frameAncestors: NONE,
    imgSrc: [...SELF, 'data:', 'blob:'],
    objectSrc: NONE,
    scriptSrc: SELF,
    styleSrc: [...SELF, "'unsafe-inline'"],
  },
  permissionsPolicy: { camera: [], geolocation: [], microphone: [], payment: [], usb: [] },
});
