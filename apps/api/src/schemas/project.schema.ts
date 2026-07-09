import { z } from 'zod';

/**
 * Zod validation schemas for project & sync request bodies (§9.3, §9.4).
 */

export const createProjectSchema = z.object({
  name: z.string().min(1, 'Project name is required').max(200),
  figmaFileUrl: z.string().min(1, 'Figma URL is required').max(2000),
});

export const updateProjectSchema = z.object({
  name: z.string().min(1, 'Project name cannot be empty').max(200).optional(),
});

export const syncSchema = z.object({
  force: z.boolean().optional().default(false),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type SyncInput = z.infer<typeof syncSchema>;
