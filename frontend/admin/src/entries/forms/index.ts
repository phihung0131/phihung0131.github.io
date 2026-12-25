import type { EntryData, EntryKind } from '@portfolio/contract';
import type { ComponentType } from 'react';
import type { RecordEditor } from '@/editing/use-record-editor';
import { ActivityForm } from './activity';
import { AwardForm } from './award';
import { CertificateForm } from './certificate';
import { ContactForm } from './contact';
import { EducationForm } from './education';
import { ExperienceForm } from './experience';
import { ProfileForm } from './profile';
import { ProjectForm } from './project';
import { SettingsForm } from './settings';
import { SkillGroupForm } from './skill-group';

export type FormProps<K extends EntryKind> = { editor: RecordEditor<EntryData<K>> };

export const entryForms: { [K in EntryKind]: ComponentType<FormProps<K>> } = {
  profile: ProfileForm,
  settings: SettingsForm,
  experience: ExperienceForm,
  project: ProjectForm,
  education: EducationForm,
  certificate: CertificateForm,
  skillGroup: SkillGroupForm,
  award: AwardForm,
  activity: ActivityForm,
  contact: ContactForm,
};
