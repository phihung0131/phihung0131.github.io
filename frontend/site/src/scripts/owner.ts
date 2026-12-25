import { OWNER_KEY, readOwnerTime } from '../lib/owner-mark';
import { $ } from './dom';

const { admin, parameter = '' } = $('[data-parameter]')?.dataset ?? {};
const until = readOwnerTime(location.hash, parameter, Date.now());
try {
  if (until === 0) localStorage.removeItem(OWNER_KEY);
  else if (until !== null) localStorage.setItem(OWNER_KEY, String(until));
} catch {}
if (admin) location.replace(admin);
