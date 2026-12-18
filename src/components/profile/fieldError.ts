import type { Parsed } from '@/domain/validation';
import { uk } from '@/i18n/uk';

/** Human message for a parse result, or undefined when valid. */
export function fieldError<T>(parsed: Parsed<T> | null): string | undefined {
  return parsed && !parsed.ok ? uk.forms.errors[parsed.error] : undefined;
}
