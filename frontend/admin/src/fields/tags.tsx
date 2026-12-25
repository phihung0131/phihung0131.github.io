import { X } from 'lucide-react';
import { useState } from 'react';
import { t } from '@/strings';
import type { FieldProps } from './context';
import { Field } from './field';

export function TagsField({ name, value, onChange }: FieldProps<string[]>) {
  const [text, setText] = useState('');
  const add = (input: string) => {
    const next = input
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag && !value.includes(tag));
    if (next.length > 0) onChange([...value, ...new Set(next)]);
    setText('');
  };
  return (
    <Field name={name} hint={t.fields.tagHint}>
      {(props) => (
        <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-edge bg-raised p-1.5 focus-within:outline-1 focus-within:outline-accent">
          {value.map((tag) => (
            <span
              key={tag}
              className="inline-flex min-h-7 items-center rounded-sm bg-ink/8 pl-2 touch:min-h-9"
            >
              <span className="break-all">{tag}</span>
              <button
                type="button"
                aria-label={t.fields.removeTag(tag)}
                onClick={() => onChange(value.filter((item) => item !== tag))}
                className="flex size-7 items-center justify-center text-muted hover:text-ink touch:size-9"
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
          <input
            {...props}
            className="h-7 min-w-32 flex-1 bg-transparent px-1.5 outline-none touch:h-9 touch:text-base"
            value={text}
            onChange={(event) => {
              const next = event.target.value;
              if (next.includes(',')) add(next);
              else setText(next);
            }}
            onBlur={() => add(text)}
            onKeyDown={(event) => {
              // Enter also ends a Vietnamese input method composition.
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                add(text);
              }
              if (event.key === 'Backspace' && text === '') onChange(value.slice(0, -1));
            }}
          />
        </div>
      )}
    </Field>
  );
}
