import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Upload,
  Download,
  FileCode,
  FileJson,
  CheckCircle2,
  Zap,
  BookOpen,
  Folder,
  Briefcase,
  Layers,
  Copy,
  Eye
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type {
  Bookmark,
  Collection,
  QuickSite,
  Article,
  Project,
  AccountProfile,
  ProjectResourceLink
} from '../../core/types';
import { NetscapeParser, type ParsedBookmarkItem } from '../../services/import-export/netscapeParser';
import type { LinkDeckBackupData } from '../../services/import-export/backupManager';
import {
  ExportService,
  type ExportScopeRequest,
  type ExportScopeType
} from '../../services/import-export/exportService';
import {
  ImportReconciliationService,
  type DuplicateReconcileMode,
  type ImportReconcileSummary
} from '../../services/import-export/importReconciliation';
import { UrlNormalizer } from '../../services/routing/urlNormalizer';

interface ImportItemWithSelection extends ParsedBookmarkItem {
  selectedType: 'quick_site' | 'bookmark' | 'article' | 'skip';
  isDuplicate?: boolean;
  isUncertain?: boolean;
}

interface ImportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookmarks: Bookmark[];
  collections: Collection[];
  quickSites?: QuickSite[];
  articles?: Article[];
  projects?: Project[];
  projectResources?: ProjectResourceLink[];
  accounts?: AccountProfile[];
  initialTab?: 'import' | 'export';
  initialExportScope?: ExportScopeRequest;
  onRefresh: () => void;
  onDeleteAllBookmarks?: () => void;
}

export const ImportExportModal: React.FC<ImportExportModalProps> = ({
  isOpen,
  onClose,
  bookmarks,
  collections,
  quickSites = [],
  articles = [],
  projects = [],
  projectResources = [],
  accounts = [],
  initialTab = 'import',
  initialExportScope,
  onRefresh
}) => {
  const [activeTab, setActiveTab] = useState<'import' | 'export'>(initialTab);

  // Import state
  const [parsedItems, setParsedItems] = useState<ImportItemWithSelection[]>([]);
  const [jsonBackupData, setJsonBackupData] = useState<LinkDeckBackupData | null>(null);
  const [isJsonBackup, setIsJsonBackup] = useState(false);
  const [fileName, setFileName] = useState<string>('');
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<ImportReconcileSummary | null>(null);
  const [inspectTab, setInspectTab] = useState<
    'all' | 'quick_site' | 'article' | 'collections' | 'projects' | 'duplicates' | 'uncertain'
  >('all');

  const [includeQuickSites, setIncludeQuickSites] = useState(true);
  const [includeBookmarks, setIncludeBookmarks] = useState(true);
  const [includeArticles, setIncludeArticles] = useState(true);
  const [includeProjects, setIncludeProjects] = useState(true);
  const [includeCollections, setIncludeCollections] = useState(true);
  const [duplicateMode, setDuplicateMode] = useState<DuplicateReconcileMode>('skip');
  const [overwriteUserEdits, setOverwriteUserEdits] = useState(false);

  // Scoped Export state
  const [exportScopeType, setExportScopeType] = useState<ExportScopeType>('all');
  const [exportCollectionId, setExportCollectionId] = useState<string>('unsorted');
  const [exportProjectId, setExportProjectId] = useState<string>('');
  const [selectedIdsForExport, setSelectedIdsForExport] = useState<string[]>([]);
  const [filteredForExport, setFilteredForExport] = useState<Bookmark[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setImportSummary(null);
    if (initialExportScope) {
      setExportScopeType(initialExportScope.type);
      if (initialExportScope.collectionId) setExportCollectionId(initialExportScope.collectionId);
      if (initialExportScope.projectId) setExportProjectId(initialExportScope.projectId);
      setSelectedIdsForExport(initialExportScope.selectedBookmarkIds || []);
      setFilteredForExport(initialExportScope.filteredBookmarks || []);
    } else {
      setExportScopeType('all');
      if (collections[0] && exportCollectionId === 'unsorted') {
        setExportCollectionId(collections[0].id);
      }
      if (projects[0] && !exportProjectId) {
        setExportProjectId(projects[0].id);
      }
    }
  }, [isOpen, initialTab, initialExportScope, collections, projects]);

  const exportDataset = useMemo(
    () => ({
      bookmarks,
      collections,
      projects,
      projectResources,
      quickSites,
      articles,
      accounts
    }),
    [bookmarks, collections, projects, projectResources, quickSites, articles, accounts]
  );

  const activeScopeRequest: ExportScopeRequest = useMemo(() => {
    return {
      type: exportScopeType,
      selectedBookmarkIds: selectedIdsForExport,
      collectionId: exportCollectionId,
      projectId: exportProjectId || projects[0]?.id,
      filteredBookmarks: filteredForExport
    };
  }, [exportScopeType, selectedIdsForExport, exportCollectionId, exportProjectId, projects, filteredForExport]);

  const exportPreview = useMemo(
    () => ExportService.buildPreview(activeScopeRequest, exportDataset),
    [activeScopeRequest, exportDataset]
  );

  if (!isOpen) return null;

  const existingCanonicalKeys = new Set([
    ...bookmarks.map(b => UrlNormalizer.canonicalKey(b.url)),
    ...quickSites.map(q => UrlNormalizer.canonicalKey(q.url)),
    ...articles.map(a => UrlNormalizer.canonicalKey(a.url))
  ]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setImportSummary(null);

    const reader = new FileReader();
    reader.onload = event => {
      const content = event.target?.result as string;
      if (!content) return;

      if (file.name.endsWith('.json')) {
        setIsJsonBackup(true);
        try {
          const parsed: LinkDeckBackupData = JSON.parse(content);
          setJsonBackupData(parsed);

          const items: ImportItemWithSelection[] = [];
          (parsed.quickSites || []).forEach(qs => {
            items.push({
              title: qs.title,
              url: qs.url,
              domain: qs.domain,
              folderPath: ['Quick Links'],
              suggestedType: 'quick_site',
              selectedType: 'quick_site',
              category: qs.category,
              isDuplicate: existingCanonicalKeys.has(UrlNormalizer.canonicalKey(qs.url))
            });
          });
          (parsed.articles || []).forEach(art => {
            items.push({
              title: art.title,
              url: art.url,
              domain: art.domain,
              folderPath: ['Articles & Read Later'],
              suggestedType: 'article',
              selectedType: 'article',
              readingStatus: art.readingStatus,
              estimatedReadingTime: art.estimatedReadingTime,
              isDuplicate: existingCanonicalKeys.has(UrlNormalizer.canonicalKey(art.url))
            });
          });
          (parsed.bookmarks || []).forEach(bm => {
            items.push({
              title: bm.title,
              url: bm.url,
              domain: bm.domain,
              folderPath: bm.collectionId ? ['Bookmarks'] : [],
              suggestedType: 'bookmark',
              selectedType: 'bookmark',
              isDuplicate: existingCanonicalKeys.has(UrlNormalizer.canonicalKey(bm.url))
            });
          });

          setParsedItems(items);
        } catch {
          alert('Invalid JSON file format.');
        }
      } else {
        setIsJsonBackup(false);
        setJsonBackupData(null);
        const items = NetscapeParser.parse(content);

        const seenInFile = new Set<string>();
        const enrichedItems: ImportItemWithSelection[] = items.map(item => {
          const canon = UrlNormalizer.canonicalKey(item.url);
          const isDupe = existingCanonicalKeys.has(canon) || seenInFile.has(canon);
          seenInFile.add(canon);
          const isUncertain = !item.serviceId && item.folderPath.length === 0;

          return {
            ...item,
            selectedType: item.suggestedType,
            isDuplicate: isDupe,
            isUncertain
          };
        });

        setParsedItems(enrichedItems);
      }
    };
    reader.readAsText(file);
  };

  const quickLinksCount =
    isJsonBackup && jsonBackupData?.quickSites
      ? jsonBackupData.quickSites.length
      : parsedItems.filter(i => i.selectedType === 'quick_site').length;

  const articlesCount =
    isJsonBackup && jsonBackupData?.articles
      ? jsonBackupData.articles.length
      : parsedItems.filter(i => i.selectedType === 'article').length;

  const bookmarksCount =
    isJsonBackup && jsonBackupData?.bookmarks
      ? jsonBackupData.bookmarks.length
      : parsedItems.filter(i => i.selectedType === 'bookmark').length;

  const projectsCount =
    isJsonBackup && jsonBackupData?.projects
      ? jsonBackupData.projects.length
      : Array.from(new Set(parsedItems.filter(i => i.projectName).map(i => i.projectName))).length;

  const collectionsCount =
    isJsonBackup && jsonBackupData?.collections
      ? jsonBackupData.collections.length
      : Array.from(new Set(parsedItems.filter(i => i.collectionName).map(i => i.collectionName))).length;

  const duplicatesCount = parsedItems.filter(i => i.isDuplicate).length;
  const uncertainCount = parsedItems.filter(i => i.isUncertain).length;

  const displayedItems = parsedItems.filter(i => {
    if (inspectTab === 'quick_site') return i.selectedType === 'quick_site';
    if (inspectTab === 'article') return i.selectedType === 'article';
    if (inspectTab === 'duplicates') return i.isDuplicate;
    if (inspectTab === 'uncertain') return i.isUncertain;
    if (inspectTab === 'projects') return !!i.projectName;
    if (inspectTab === 'collections') return !!i.collectionName && i.selectedType === 'bookmark';
    return true;
  });

  const handleExecuteImport = async (importAll = false) => {
    if (parsedItems.length === 0 && !jsonBackupData) return;
    setImporting(true);

    try {
      let summary: ImportReconcileSummary;
      if (isJsonBackup && jsonBackupData) {
        summary = await ImportReconciliationService.reconcileJsonBackup(
          {
            bookmarks: importAll || includeBookmarks ? jsonBackupData.bookmarks : [],
            quickSites: importAll || includeQuickSites ? jsonBackupData.quickSites : [],
            articles: importAll || includeArticles ? jsonBackupData.articles : [],
            projects: importAll || includeProjects ? jsonBackupData.projects : [],
            collections: importAll || includeCollections ? jsonBackupData.collections : [],
            projectResources: importAll || includeProjects ? jsonBackupData.projectResources : []
          },
          duplicateMode,
          overwriteUserEdits
        );
      } else {
        summary = await ImportReconciliationService.importParsedItems(parsedItems, {
          duplicateMode,
          overwriteUserEdits,
          includeQuickSites: importAll ? true : includeQuickSites,
          includeBookmarks: importAll ? true : includeBookmarks,
          includeArticles: importAll ? true : includeArticles,
          includeProjects: importAll ? true : includeProjects,
          includeCollections: importAll ? true : includeCollections
        });
      }

      if (summary.newEntries > 0 || summary.updatedEntries > 0) {
        confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
      }
      setImportSummary(summary);
      onRefresh();
    } catch (err) {
      alert('Import failed: ' + (err as Error).message);
    } finally {
      setImporting(false);
    }
  };

  const slugifyFilename = (label: string) =>
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'linkdeck-export';

  const handleExportHtml = () => {
    if (exportPreview.totalItems === 0 && exportPreview.foldersCount === 0) return;
    const html = ExportService.exportHtml(activeScopeRequest, exportDataset);
    const prefix = slugifyFilename(exportPreview.scopeLabel);
    downloadFile(html, `${prefix}-${new Date().toISOString().slice(0, 10)}.html`, 'text/html');
  };

  const handleExportJson = () => {
    if (exportPreview.totalItems === 0 && exportPreview.foldersCount === 0) return;
    const json = ExportService.exportJson(activeScopeRequest, exportDataset);
    const prefix = slugifyFilename(exportPreview.scopeLabel);
    downloadFile(json, `${prefix}-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
  };

  const downloadFile = (content: string, filename: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="w-full max-w-3xl bg-deck-card border border-deck-border rounded-2xl shadow-2xl overflow-hidden my-8"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-deck-border bg-deck-elevated/80">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                {activeTab === 'import' ? <Upload size={22} /> : <Download size={22} />}
              </div>
              <div>
                <h3 className="text-base font-semibold text-deck-text">
                  Import, Reconcile &amp; Scoped Export
                </h3>
                <p className="text-xs text-deck-text-muted">
                  Idempotent Chrome HTML import &amp; selective scoped exports
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-deck-text-muted hover:text-deck-text hover:bg-deck-hover transition"
            >
              <X size={18} />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-deck-border bg-deck-elevated/40 px-6 pt-2">
            <button
              onClick={() => setActiveTab('import')}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
                activeTab === 'import'
                  ? 'border-deck-accent text-deck-accent'
                  : 'border-transparent text-deck-text-secondary hover:text-deck-text'
              }`}
            >
              <Upload size={14} />
              <span>Import Bookmarks</span>
            </button>
            <button
              onClick={() => setActiveTab('export')}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
                activeTab === 'export'
                  ? 'border-deck-accent text-deck-accent'
                  : 'border-transparent text-deck-text-secondary hover:text-deck-text'
              }`}
            >
              <Download size={14} />
              <span>Scoped Export</span>
            </button>
          </div>

          <div className="p-6 max-h-[76vh] overflow-y-auto">
            {activeTab === 'import' ? (
              <div className="space-y-5">
                <label className="border-2 border-dashed border-deck-border hover:border-deck-accent/60 rounded-2xl p-5 flex flex-col items-center justify-center cursor-pointer bg-deck-elevated/30 hover:bg-deck-elevated/60 transition group text-center">
                  <Upload size={26} className="text-deck-text-muted group-hover:text-deck-accent transition mb-2" />
                  <span className="text-sm font-semibold text-deck-text mb-1">
                    Select Bookmark HTML or LinkDeck JSON File
                  </span>
                  <span className="text-xs text-deck-text-muted max-w-md">
                    Re-importing the same file is safe: canonical URL matching prevents duplicates automatically.
                  </span>
                  <input
                    type="file"
                    accept=".html,.htm,.json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                {parsedItems.length > 0 && (
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-deck-text-secondary">
                          Import Analysis ({fileName})
                        </span>
                        {isJsonBackup ? (
                          <span className="text-[11px] font-mono text-cyan-400 flex items-center gap-1">
                            <FileJson size={13} /> LinkDeck JSON Backup
                          </span>
                        ) : (
                          <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                            <FileCode size={13} /> Netscape Bookmark HTML
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        <div className="p-2.5 rounded-xl bg-deck-elevated border border-deck-border text-center">
                          <div className="text-[11px] text-amber-400 font-medium flex items-center justify-center gap-1">
                            <Zap size={12} /> Quick Links
                          </div>
                          <div className="text-base font-bold text-deck-text mt-1">{quickLinksCount}</div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-deck-elevated border border-deck-border text-center">
                          <div className="text-[11px] text-cyan-400 font-medium flex items-center justify-center gap-1">
                            <Layers size={12} /> Bookmarks
                          </div>
                          <div className="text-base font-bold text-deck-text mt-1">{bookmarksCount}</div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-deck-elevated border border-deck-border text-center">
                          <div className="text-[11px] text-emerald-400 font-medium flex items-center justify-center gap-1">
                            <BookOpen size={12} /> Articles
                          </div>
                          <div className="text-base font-bold text-deck-text mt-1">{articlesCount}</div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-deck-elevated border border-deck-border text-center">
                          <div className="text-[11px] text-pink-400 font-medium flex items-center justify-center gap-1">
                            <Briefcase size={12} /> Projects
                          </div>
                          <div className="text-base font-bold text-deck-text mt-1">{projectsCount}</div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-deck-elevated border border-deck-border text-center">
                          <div className="text-[11px] text-indigo-400 font-medium flex items-center justify-center gap-1">
                            <Folder size={12} /> Folders
                          </div>
                          <div className="text-base font-bold text-deck-text mt-1">{collectionsCount}</div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-deck-elevated border border-deck-border text-center">
                          <div className="text-[11px] text-deck-text-secondary font-medium flex items-center justify-center gap-1">
                            <Copy size={12} /> Existing
                          </div>
                          <div className="text-base font-bold text-deck-text mt-1">{duplicatesCount}</div>
                        </div>
                      </div>
                    </div>

                    {/* Inspection Sub-tabs */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-deck-border">
                      {[
                        { id: 'all', label: `All (${parsedItems.length})` },
                        { id: 'quick_site', label: `Quick Links (${quickLinksCount})` },
                        { id: 'article', label: `Articles (${articlesCount})` },
                        { id: 'collections', label: `Collections (${collectionsCount})` },
                        { id: 'projects', label: `Projects (${projectsCount})` },
                        { id: 'duplicates', label: `Duplicates (${duplicatesCount})` },
                        { id: 'uncertain', label: `Uncertain (${uncertainCount})` }
                      ].map(t => (
                        <button
                          key={t.id}
                          onClick={() => setInspectTab(t.id as any)}
                          className={`px-2.5 py-1 text-xs rounded-lg whitespace-nowrap transition ${
                            inspectTab === t.id
                              ? 'bg-deck-accent/15 text-deck-accent font-semibold'
                              : 'text-deck-text-secondary hover:text-deck-text hover:bg-deck-elevated'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    {/* Inspection List */}
                    <div className="max-h-40 overflow-y-auto space-y-1.5 p-2 rounded-xl bg-deck-elevated/40 border border-deck-border">
                      {displayedItems.length > 0 ? (
                        displayedItems.slice(0, 50).map((it, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-deck-card border border-deck-border/60 text-xs"
                          >
                            <div className="truncate">
                              <span className="font-semibold text-deck-text">{it.title}</span>
                              <span className="text-[11px] text-deck-text-muted ml-2 font-mono">{it.domain}</span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {it.isDuplicate && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400">
                                  Existing
                                </span>
                              )}
                              <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-deck-elevated text-deck-text-muted">
                                {it.selectedType}
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="p-4 text-center text-deck-text-muted text-xs">
                          No items in this filter.
                        </div>
                      )}
                    </div>

                    {/* Import & Reconciliation Options */}
                    <div className="p-4 rounded-xl bg-deck-elevated/50 border border-deck-border space-y-3">
                      <span className="text-xs font-bold text-deck-text uppercase tracking-wider block">
                        Duplicate Reconciliation &amp; Filters
                      </span>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                        {[
                          { label: 'Quick Links', checked: includeQuickSites, set: setIncludeQuickSites },
                          { label: 'Bookmarks', checked: includeBookmarks, set: setIncludeBookmarks },
                          { label: 'Articles', checked: includeArticles, set: setIncludeArticles },
                          { label: 'Projects', checked: includeProjects, set: setIncludeProjects },
                          { label: 'Collections', checked: includeCollections, set: setIncludeCollections }
                        ].map(opt => (
                          <label key={opt.label} className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={opt.checked}
                              onChange={e => opt.set(e.target.checked)}
                              className="text-deck-accent rounded focus:ring-0"
                            />
                            <span className="text-deck-text-secondary">{opt.label}</span>
                          </label>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-deck-border space-y-2 text-xs">
                        <div className="flex flex-wrap items-center gap-4">
                          <span className="text-deck-text-secondary font-medium">Duplicate handling:</span>
                          {(
                            [
                              { id: 'skip', label: 'Skip duplicates (Default)' },
                              { id: 'update', label: 'Update existing entries' },
                              { id: 'keep', label: 'Import duplicates intentionally' }
                            ] as const
                          ).map(mode => (
                            <label key={mode.id} className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                name="dupMode"
                                value={mode.id}
                                checked={duplicateMode === mode.id}
                                onChange={() => setDuplicateMode(mode.id)}
                                className="text-deck-accent focus:ring-0"
                              />
                              <span className="text-deck-text">{mode.label}</span>
                            </label>
                          ))}
                        </div>

                        {duplicateMode === 'update' && (
                          <label className="flex items-center gap-2 cursor-pointer text-[11px] text-deck-text-secondary pt-1">
                            <input
                              type="checkbox"
                              checked={overwriteUserEdits}
                              onChange={e => setOverwriteUserEdits(e.target.checked)}
                              className="rounded text-deck-accent focus:ring-0"
                            />
                            <span>
                              Overwrite user-edited titles &amp; tags (unchecked preserves your custom edits and only fills missing metadata)
                            </span>
                          </label>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-deck-text-muted">
                        Canonical URL matching preserves query IDs &amp; account routes.
                      </span>

                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button
                          disabled={importing}
                          onClick={() => handleExecuteImport(false)}
                          className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-semibold bg-deck-elevated hover:bg-deck-hover border border-deck-border text-deck-text transition"
                        >
                          Import Selected
                        </button>
                        <button
                          disabled={importing}
                          onClick={() => handleExecuteImport(true)}
                          className="flex-1 sm:flex-none px-5 py-2 rounded-xl text-xs font-semibold bg-deck-accent hover:opacity-90 text-white transition flex items-center justify-center gap-2"
                        >
                          <CheckCircle2 size={14} />
                          <span>{importing ? 'Importing...' : 'Import Everything'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {importSummary && (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
                      <CheckCircle2 size={16} />
                      <span>Import Complete — Reconciliation Summary</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-deck-card border border-deck-border">
                        <div className="text-deck-text-muted text-[10px]">New Entries</div>
                        <div className="font-bold text-emerald-400 text-sm">{importSummary.newEntries}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-deck-card border border-deck-border">
                        <div className="text-deck-text-muted text-[10px]">Updated</div>
                        <div className="font-bold text-cyan-400 text-sm">{importSummary.updatedEntries}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-deck-card border border-deck-border">
                        <div className="text-deck-text-muted text-[10px]">Skipped Duplicates</div>
                        <div className="font-bold text-amber-400 text-sm">{importSummary.skippedDuplicates}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-deck-card border border-deck-border">
                        <div className="text-deck-text-muted text-[10px]">Errors</div>
                        <div className="font-bold text-rose-400 text-sm">{importSummary.errors}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* SCOPED EXPORT TAB */
              <div className="space-y-5">
                {/* Scope Selector */}
                <div className="space-y-3">
                  <label className="text-xs font-bold uppercase tracking-wider text-deck-text-secondary block">
                    1. Choose Export Scope
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    {[
                      { id: 'all' as ExportScopeType, label: 'All Library Data' },
                      { id: 'collection' as ExportScopeType, label: 'Collection & Subfolders' },
                      { id: 'project' as ExportScopeType, label: 'Project & Resources' },
                      { id: 'selected' as ExportScopeType, label: `Selected (${selectedIdsForExport.length})` },
                      { id: 'filtered' as ExportScopeType, label: `Filtered (${filteredForExport.length})` },
                      { id: 'articles' as ExportScopeType, label: `Articles (${articles.length})` }
                    ].map(opt => {
                      const disabled =
                        (opt.id === 'selected' && selectedIdsForExport.length === 0) ||
                        (opt.id === 'filtered' && filteredForExport.length === 0) ||
                        (opt.id === 'project' && projects.length === 0);
                      const active = exportScopeType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => setExportScopeType(opt.id)}
                          className={`px-3 py-2 rounded-xl border text-left font-medium transition disabled:opacity-40 ${
                            active
                              ? 'bg-deck-accent/15 border-deck-accent text-deck-accent font-semibold'
                              : 'bg-deck-elevated/60 border-deck-border text-deck-text hover:bg-deck-elevated'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {exportScopeType === 'collection' && (
                    <div>
                      <label className="text-xs text-deck-text-secondary block mb-1">
                        Target Folder (includes all nested subfolders):
                      </label>
                      <select
                        value={exportCollectionId}
                        onChange={e => setExportCollectionId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-deck-elevated border border-deck-border text-xs text-deck-text outline-none focus:border-deck-accent"
                      >
                        <option value="unsorted">Unsorted</option>
                        {collections.map(col => (
                          <option key={col.id} value={col.id}>
                            {col.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {exportScopeType === 'project' && projects.length > 0 && (
                    <div>
                      <label className="text-xs text-deck-text-secondary block mb-1">
                        Target Project Workspace:
                      </label>
                      <select
                        value={exportProjectId || projects[0]?.id}
                        onChange={e => setExportProjectId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-deck-elevated border border-deck-border text-xs text-deck-text outline-none focus:border-deck-accent"
                      >
                        {projects.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Live Export Preview */}
                <div className="p-4 rounded-xl bg-deck-elevated/60 border border-deck-border space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-deck-text flex items-center gap-1.5">
                      <Eye size={14} className="text-deck-accent" />
                      <span>Export Preview: {exportPreview.scopeLabel}</span>
                    </span>
                    <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-deck-card border border-deck-border text-deck-accent">
                      {exportPreview.totalItems} item{exportPreview.totalItems === 1 ? '' : 's'}
                    </span>
                  </div>

                  {exportPreview.structurePreview.length > 0 ? (
                    <pre className="text-[11px] font-mono text-deck-text-secondary bg-deck-card border border-deck-border rounded-lg p-3 max-h-36 overflow-y-auto whitespace-pre-wrap">
                      {exportPreview.structurePreview.join('\n')}
                    </pre>
                  ) : (
                    <div className="text-xs text-deck-text-muted py-2">
                      No items found in this scope.
                    </div>
                  )}
                </div>

                {/* Format Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-deck-elevated/40 border border-deck-border space-y-3">
                    <div className="flex items-center gap-2 text-deck-text font-semibold text-sm">
                      <FileCode className="text-emerald-400" size={18} />
                      <span>Chrome-Compatible HTML</span>
                    </div>
                    <p className="text-xs text-deck-text-muted">
                      Preserves exact folder hierarchy and LinkDeck metadata for lossless re-import.
                    </p>
                    <button
                      onClick={handleExportHtml}
                      disabled={exportPreview.totalItems === 0}
                      className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center gap-2 transition"
                    >
                      <Download size={14} />
                      <span>Download Scoped HTML</span>
                    </button>
                  </div>

                  <div className="p-4 rounded-xl bg-deck-elevated/40 border border-deck-border space-y-3">
                    <div className="flex items-center gap-2 text-deck-text font-semibold text-sm">
                      <FileJson className="text-cyan-400" size={18} />
                      <span>LinkDeck JSON Backup</span>
                    </div>
                    <p className="text-xs text-deck-text-muted">
                      Exports ONLY the selected scope with projects, folders, and routing metadata.
                    </p>
                    <button
                      onClick={handleExportJson}
                      disabled={exportPreview.totalItems === 0}
                      className="w-full py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center gap-2 transition"
                    >
                      <Download size={14} />
                      <span>Download Scoped JSON</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
