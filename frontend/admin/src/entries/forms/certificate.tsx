import { FieldGroup, FieldRow } from '@/fields/field';
import { LocalizedField } from '@/fields/localized';
import { LogoField } from '@/fields/logo';
import { MediaField } from '@/fields/media';
import { MonthField, TextField, UrlField } from '@/fields/simple';
import { t } from '@/strings';
import type { FormProps } from '.';

export function CertificateForm({ editor: { bind } }: FormProps<'certificate'>) {
  return (
    <>
      <FieldGroup title={t.fields.groups.main}>
        <LocalizedField {...bind('name')} />
        <LocalizedField {...bind('issuer')} />
        <FieldRow>
          <MonthField {...bind('issued')} />
          <MonthField {...bind('expires')} />
        </FieldRow>
        <FieldRow>
          <TextField {...bind('credentialId')} />
          <UrlField {...bind('verifyUrl')} />
        </FieldRow>
      </FieldGroup>
      <FieldGroup title={t.fields.groups.media}>
        <FieldRow>
          <LogoField {...bind('logoId')} />
          <MediaField allowPdf {...bind('fileId')} />
        </FieldRow>
      </FieldGroup>
    </>
  );
}
