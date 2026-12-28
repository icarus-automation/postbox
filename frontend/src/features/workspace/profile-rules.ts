import { z } from 'zod'
import { isHttpUrl } from '@/lib/links'

/** The rules for a workspace's name and website, which creating and editing share. */
export const profileRules = {
  name: z
    .string()
    .trim()
    .min(1, 'Enter your organization name.')
    .max(100, 'Use 100 characters or fewer.'),
  website: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || isHttpUrl(value),
      'Enter a link that starts with http:// or https://.',
    ),
}
