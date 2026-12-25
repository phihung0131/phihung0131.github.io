import type { Locale, MediaRecord } from '@portfolio/contract';
import type { Editor } from '@tiptap/core';
import type { Transaction } from '@tiptap/pm/state';

/** Images go next to a block of text, so that dropping one never splits a word. */
function besideText(editor: Editor, position: number) {
  const $position = editor.state.doc.resolve(position);
  const { parent, parentOffset } = $position;
  if (!parent.isTextblock || parent.content.size === 0) return position;
  return parentOffset === 0 ? $position.before() : $position.after();
}

/** Uploads take a while. The position moves along with whatever is typed in the meantime. */
export async function insertImagesAt(
  editor: Editor,
  position: number,
  locale: Locale,
  upload: () => Promise<MediaRecord[]>,
) {
  let current = position;
  const follow = ({ transaction }: { transaction: Transaction }) => {
    current = transaction.mapping.map(current);
  };
  editor.on('transaction', follow);
  const records = await upload();
  editor.off('transaction', follow);
  if (editor.isDestroyed || records.length === 0) return;
  const nodes = records
    .filter((record) => record.mime.startsWith('image/'))
    .map((record) => ({ type: 'image', attrs: { mediaId: record.id, alt: record.alt[locale] } }));
  editor.chain().insertContentAt(besideText(editor, current), nodes).focus().run();
}
