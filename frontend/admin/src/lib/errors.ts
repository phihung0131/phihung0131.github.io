import { toast } from 'sonner';
import { t } from '@/strings';
import { ApiFailure } from './api';

export const errorMessage = (error: unknown) =>
  error instanceof ApiFailure ? t.errors[error.code] : t.errors.internal;

export function toastError(error: unknown) {
  if (error instanceof ApiFailure && error.code === 'unauthorized') return;
  toast.error(errorMessage(error));
}
