import type { MediaRecord } from '@portfolio/contract';
import { useState } from 'react';
import { t } from '@/strings';
import { Screen } from '@/ui/layout';
import { MediaBrowser } from './browser';
import { MediaDetails } from './details';

export function MediaLibrary() {
  const [selected, setSelected] = useState<MediaRecord | null>(null);
  return (
    <Screen title={t.media.title}>
      <MediaBrowser
        allowPdf
        selectedId={selected?.id}
        onSelect={setSelected}
        onUploaded={setSelected}
      />
      {selected && (
        <MediaDetails key={selected.id} media={selected} onClose={() => setSelected(null)} />
      )}
    </Screen>
  );
}
