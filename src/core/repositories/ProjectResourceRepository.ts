import { db } from '../db/database';
import type { ProjectPurpose, ProjectResourceLink, ProjectStage } from '../types';

export function normalizeProjectPurpose(stage?: ProjectStage): ProjectPurpose {
  if (!stage) return 'other';
  if (stage === 'distribution') return 'publishing';
  if (stage === 'web') return 'website';
  return stage;
}

export class ProjectResourceRepository {
  static async getAll(): Promise<ProjectResourceLink[]> {
    return db.projectResources.orderBy('sortOrder').toArray();
  }

  static async getByProject(projectId: string): Promise<ProjectResourceLink[]> {
    return db.projectResources.where('projectId').equals(projectId).sortBy('sortOrder');
  }

  static async getByBookmark(bookmarkId: string): Promise<ProjectResourceLink[]> {
    return db.projectResources.where('bookmarkId').equals(bookmarkId).toArray();
  }

  static async linkBookmark(params: {
    bookmarkId: string;
    projectId: string;
    purpose?: ProjectStage;
    customGroup?: string;
    isPinned?: boolean;
  }): Promise<ProjectResourceLink> {
    const existing = await db.projectResources
      .where('[projectId+bookmarkId]')
      .equals([params.projectId, params.bookmarkId])
      .first();

    const purpose = normalizeProjectPurpose(params.purpose);

    if (existing) {
      await db.projectResources.update(existing.id, {
        purpose: params.purpose ? purpose : existing.purpose,
        customGroup: params.customGroup !== undefined ? params.customGroup : existing.customGroup,
        isPinned: params.isPinned !== undefined ? params.isPinned : existing.isPinned
      });
      return { ...existing, purpose: params.purpose ? purpose : existing.purpose };
    }

    const count = await db.projectResources.where('projectId').equals(params.projectId).count();
    const link: ProjectResourceLink = {
      id: 'pr_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now(),
      bookmarkId: params.bookmarkId,
      projectId: params.projectId,
      purpose,
      customGroup: params.customGroup,
      isPinned: !!params.isPinned,
      sortOrder: count + 1,
      createdAt: Date.now()
    };
    await db.projectResources.add(link);

    // Keep legacy bookmark.projectId synced if it didn't have one yet
    const bm = await db.bookmarks.get(params.bookmarkId);
    if (bm && !bm.projectId) {
      await db.bookmarks.update(bm.id, { projectId: params.projectId, projectStage: purpose });
    }

    return link;
  }

  static async unlinkBookmark(projectId: string, bookmarkId: string): Promise<void> {
    await db.transaction('rw', [db.projectResources, db.bookmarks], async () => {
      await db.projectResources
        .where('[projectId+bookmarkId]')
        .equals([projectId, bookmarkId])
        .delete();

      const bm = await db.bookmarks.get(bookmarkId);
      if (bm && bm.projectId === projectId) {
        const remaining = await db.projectResources.where('bookmarkId').equals(bookmarkId).first();
        await db.bookmarks.update(bookmarkId, {
          projectId: remaining?.projectId,
          projectStage: remaining?.purpose
        });
      }
    });
  }

  static async updateLink(id: string, updates: Partial<ProjectResourceLink>): Promise<void> {
    await db.projectResources.update(id, updates);
  }

  static async togglePin(id: string): Promise<void> {
    const link = await db.projectResources.get(id);
    if (link) {
      await db.projectResources.update(id, { isPinned: !link.isPinned });
    }
  }
}
