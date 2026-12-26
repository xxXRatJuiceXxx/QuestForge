import { z } from 'zod';

export const canonicalUuidSchema = z.uuid().transform((id) => id.toLowerCase());
