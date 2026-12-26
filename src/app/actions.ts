import { Items, Projects } from '../core/repositories/LibraryRepository';
import type { AccountProfile, LibraryItem } from '../core/types';
import { detectDesign } from '../services/design/platforms';
import { GoogleAccountRouter } from '../services/routing/GoogleAccountRouter';
import { attempt, clearSelection, getUi, notify, openDialog, setUi } from './ui';

/** Opens a link in a new tab through the account it is bound to. */
export function openItem(item: LibraryItem, accounts: AccountProfile[], chosen?: AccountProfile | 'browser'): void {
  if (!chosen && item.accountProfileId === 'ask') {
    openDialog({ kind: 'pick-account', item });
    return;
  }
  const account =
    chosen === 'browser' || (!chosen && item.accountProfileId === 'default')
      ? undefined
      : (chosen ?? accounts.find(a => a.id === item.accountProfileId) ?? accounts.find(a => a.isDefault));
  if (!GoogleAccountRouter.isValidUrl(item.url)) {
    notify('This item does not have a web address that can be opened.', 'error');
    return;
  }
  window.open(GoogleAccountRouter.resolve(item.url, account).resolvedUrl, '_blank', 'noopener,noreferrer');
  attempt(Items.recordOpen(item.id));
}

export function showDetails(item: LibraryItem, projectId?: string): void {
  setUi({ panel: { id: item.id, projectId }, menu: undefined });
  if (item.design) attempt(Items.recordDesignView(item.id));
}

export function copyLink(url: string): void {
  attempt(navigator.clipboard.writeText(url).then(() => notify('Link copied')));
}

export function copyLinks(items: LibraryItem[]): void {
  const urls = items.map(i => i.url.trim()).filter(Boolean);
  if (urls.length === 0) {
    notify('No URLs to copy.', 'error');
    return;
  }
  const label = urls.length === 1 ? 'Copied 1 URL' : `Copied ${urls.length} URLs`;
  attempt(navigator.clipboard.writeText(urls.join('\n')).then(() => notify(label)));
}

/** On when any target is off, so mixed selections end up all on. */
export function toggleFlag(items: LibraryItem[], flag: 'isPinned' | 'isFavorite' | 'isHidden'): void {
  const on = !items.every(i => i[flag]);
  const verb = {
    isPinned: on ? 'Pinned' : 'Unpinned',
    isFavorite: on ? 'Favorited' : 'Unfavorited',
    isHidden: on ? 'Hid' : 'Showed'
  }[flag];
  attempt(Items.patch(items.map(i => i.id), { [flag]: on }, verb));
}

export function setDesignReference(items: LibraryItem[], on: boolean): void {
  attempt(
    Items.setDesignReference(items.map(i => i.id), on, i => ({ platform: detectDesign(i.url)?.platform ?? 'other' }))
  );
}

export function dropOnCollection(ids: string[], collectionId: string | undefined): void {
  attempt(Items.move(ids, collectionId).then(clearSelection));
}

export function dropOnProject(ids: string[], projectId: string): void {
  attempt(Projects.assign(ids, projectId).then(clearSelection));
}

export function deleteItems(ids: string[]): void {
  attempt(
    Items.remove(ids).then(() => {
      clearSelection();
      if (ids.includes(getUi().panel?.id ?? '')) setUi({ panel: undefined });
    })
  );
}
