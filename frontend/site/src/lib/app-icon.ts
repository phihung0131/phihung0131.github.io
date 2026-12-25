import { accents } from './content';
import { markTile } from './mark';
import { iconColors } from './theme';

export const appIcon = () => markTile(iconColors(accents.dark));
