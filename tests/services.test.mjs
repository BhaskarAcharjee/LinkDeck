import assert from 'node:assert';
import { test } from 'node:test';
import { detectDesign, parseDesignTitle } from '../src/services/design/platforms.ts';
import { exportHtml, previewExport, scopeLibrary } from '../src/services/import-export/exportService.ts';
import { buildLibraryFromHtml, resolveCollectionPath } from '../src/services/import-export/htmlImport.ts';
import { NetscapeParser } from '../src/services/import-export/netscapeParser.ts';
import { buildTree, getDescendantIds, getPathName } from '../src/services/library/collectionTree.ts';
import { convertItem, estimateReadingTime } from '../src/services/library/itemFactory.ts';
import { planMerge } from '../src/services/library/mergeLibrary.ts';
import { normalizeProjectPurpose } from '../src/services/library/projectPurpose.ts';
import { validateLibrary } from '../src/services/library/validateLibrary.ts';
import { suggest } from '../src/services/organization/smartClassifier.ts';
import { bookmarkletCode, readSavedPage } from '../src/services/previews/previewService.ts';
import { rankQuickLinks, SearchIndex } from '../src/services/search/searchEngine.ts';
import { UrlNormalizer } from '../src/services/routing/urlNormalizer.ts';
import { collection, item, library, link, project } from './helpers.mjs';

const tree = [
  collection('c_root', 'Development Resources'),
  collection('c_child', 'Android Development', 'c_root', 2),
  collection('c_grand', 'Jetpack Compose', 'c_child', 3),
  collection('c_other', 'Design Resources', undefined, 4)
];
const data = library({
  items: [
    item('bm_dev', 'https://developer.android.com/compose', { collectionId: 'c_grand', title: 'Compose <Docs> & "more"', tags: ['ui', 'kotlin'], notes: 'line one\nline two' }),
    item('bm_des', 'https://dribbble.com/shots/123-Paywall', { collectionId: 'c_other', title: 'Paywall', design: { platform: 'dribbble', creator: 'Ana', previewUrl: 'https://cdn.example.com/a.png' } }),
    item('qs_ai', 'https://chatgpt.com/', { type: 'quick_link', collectionId: 'c_root', title: 'ChatGPT', isPinned: true }),
    item('art_1', 'https://medium.com/modern-arch', { type: 'article', title: 'Modern AI architecture', readingStatus: 'reading' })
  ],
  collections: tree,
  projects: [project('p_1', 'Pencilate'), project('p_2', 'ReactionCam')],
  projectItems: [
    link('l1', 'p_1', 'bm_dev'), link('l2', 'p_2', 'bm_dev'),
    link('l3', 'p_1', 'bm_des', { purpose: 'design', customGroup: 'Paywall' }), link('l4', 'p_2', 'bm_des', { purpose: 'design' })
  ]
});

test('browser bookmark files parse with folders', () => {
  const parsed = NetscapeParser.parse(`<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
    <DT><H3 ADD_DATE="1600000000">Android Tools</H3>
    <DL><p>
        <DT><A HREF="https://play.google.com/console" ADD_DATE="1600000001">Google Play Console</A>
        <DT><A HREF="https://console.firebase.google.com" ADD_DATE="1600000002">Firebase Console</A>
    </DL><p>
</DL><p>`);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].title, 'Google Play Console');
  assert.deepEqual(parsed[0].folderPath, ['Android Tools']);
});

test('older LinkDeck HTML attributes still import', () => {
  const parsed = NetscapeParser.parse(`<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
    <DT><H3>Tools</H3>
    <DL><p>
        <DT><A HREF="https://console.cloud.google.com" DATA-LINKDECK-TYPE="quick_site" DATA-LINKDECK-ACCOUNT="acc_dev">Google Cloud</A>
        <DT><A HREF="https://blog.google/technology/ai/gemini-2-5/" DATA-LINKDECK-TYPE="article" DATA-LINKDECK-STATUS="unread">Gemini</A>
        <DT><A HREF="https://play.google.com/console/developers/app/123" DATA-LINKDECK-TYPE="bookmark" DATA-LINKDECK-PROJECT="Pencilate" DATA-LINKDECK-STAGE="production">Play Store</A>
    </DL><p>
</DL><p>`);
  assert.deepEqual(parsed.map(p => p.suggestedType), ['quick_link', 'article', 'bookmark']);
  assert.equal(parsed[0].linkDeckAccount, 'acc_dev');
  assert.equal(parsed[1].readingStatus, 'unread');
  assert.equal(parsed[2].projectName, 'Pencilate');
  assert.equal(parsed[2].projectStage, 'production');
});

test('links are classified and empty titles resolved', () => {
  const chat = NetscapeParser.classifyItem('https://chat.openai.com/auth/login', '', ['Bookmarks bar']);
  assert.equal(chat.title, 'ChatGPT');
  assert.equal(chat.suggestedType, 'quick_link');
  assert.equal(NetscapeParser.classifyItem('https://medium.com/@a/modern-architecture-guide-2026', 'Guide', ['App Dev']).suggestedType, 'article');
  assert.equal(NetscapeParser.classifyItem('https://play.google.com/console/developers/app/12345/tracks', 'Releases', ['App']).suggestedType, 'bookmark');
});

test('reading time', () => {
  assert.ok(estimateReadingTime('Short title') >= 1 && estimateReadingTime('Short title') <= 5);
  assert.equal(estimateReadingTime('Deep Tech Guide', 'word '.repeat(800)), 4);
});

test('changing type keeps the id and every relationship field', () => {
  const start = item('bm', 'https://claude.ai/chats?utm_source=x', {
    collectionId: 'c1', tags: ['ai'], notes: 'n', accountProfileId: 'acc', isFavorite: true, isPinned: true, openCount: 42
  });
  const quick = convertItem(start, 'quick_link');
  const article = convertItem(quick, 'article');
  const back = convertItem(article, 'bookmark');
  assert.equal(quick.launcherCategory, 'ai');
  assert.equal(article.readingStatus, 'unread');
  for (const x of [quick, article, back]) {
    for (const k of ['id', 'url', 'collectionId', 'tags', 'notes', 'accountProfileId', 'isFavorite', 'isPinned', 'openCount', 'createdAt']) {
      assert.deepEqual(x[k], start[k], k);
    }
  }
});

test('collection tree, nesting and loops', () => {
  assert.equal(buildTree(tree).length, 2);
  assert.equal(buildTree(tree)[0].children[0].children[0].collection.id, 'c_grand');
  assert.deepEqual(getDescendantIds(tree, 'c_root').sort(), ['c_child', 'c_grand']);
  assert.equal(getPathName(tree, 'c_grand'), 'Development Resources / Android Development / Jetpack Compose');
  const loop = [collection('a', 'A', 'b'), collection('b', 'B', 'a'), collection('x', 'X', 'missing')];
  assert.equal(new Set(buildTree(loop).flatMap(function ids(n) { return [n.collection.id, ...n.children.flatMap(ids)]; })).size, 3);
});

test('old project stages map to purposes', () => {
  assert.equal(normalizeProjectPurpose('distribution'), 'publishing');
  assert.equal(normalizeProjectPurpose('web'), 'website');
  assert.equal(normalizeProjectPurpose('backend'), 'backend');
  assert.equal(normalizeProjectPurpose('production'), 'other');
});

test('design platforms are detected from the address', () => {
  const cases = [
    ['https://dribbble.com/shots/24673864-Video-Editor', 'dribbble', true],
    ['https://dribbble.com/', 'dribbble', false],
    ['https://www.behance.net/gallery/258282561/Yello?tracking_source=search_projects|bus&l=1', 'behance', true],
    ['https://www.figma.com/community/file/123/Kit', 'figma', true],
    ['https://www.figma.com/design/abc/My-private-file', 'figma', false],
    ['https://mobbin.com/apps', 'other', true]
  ];
  for (const [url, platform, isReference] of cases) assert.deepEqual(detectDesign(url), { platform, isReference }, url);
  assert.equal(detectDesign('https://notdribbble.com/shots/1'), undefined);
  assert.equal(detectDesign('https://github.com/a/b'), undefined);
  assert.deepEqual(parseDesignTitle('Quiz App by Ana Li on Dribbble', 'dribbble'), { title: 'Quiz App', creator: 'Ana Li' });
});

test('one design piece has one key, whatever tracking the address carries', () => {
  const k = UrlNormalizer.canonicalKey;
  assert.equal(k('https://www.behance.net/gallery/1/Name?tracking_source=a|b&l=1'), k('https://behance.net/gallery/1/Renamed'));
  assert.notEqual(k('https://dribbble.com/shots/1-a'), k('https://dribbble.com/shots/2-a'));
});

test('search covers title, address, tag, collection, project, platform and notes', () => {
  const index = new SearchIndex(data);
  const ids = q => index.items(q).map(i => i.id);
  assert.deepEqual(ids('docs'), ['bm_dev']);
  assert.deepEqual(ids('android.com'), ['bm_dev']);
  assert.deepEqual(ids('kotlin'), ['bm_dev']);
  assert.deepEqual(ids('design resources'), ['bm_des']);
  assert.deepEqual(ids('reactioncam').sort(), ['bm_des', 'bm_dev']);
  assert.deepEqual(ids('dribbble'), ['bm_des']);
  assert.deepEqual(ids('line two'), ['bm_dev']);
  assert.deepEqual(new SearchIndex(data, false).items('line two'), []);
  assert.deepEqual(ids('pencilate compose'), ['bm_dev']);
  assert.deepEqual(ids('nothinglikethis'), []);
  assert.deepEqual(ids('@ai chat'), ['qs_ai']);
  assert.deepEqual(index.universal('@project pencil').map(h => h.kind), ['project']);
  assert.ok(index.universal('android').some(h => h.kind === 'collection'));
});

test('launcher ranking: pinned first, hidden never', () => {
  const quick = (id, extra) => item(id, `https://${id}.com`, { type: 'quick_link', ...extra });
  const ranked = rankQuickLinks([quick('a', { openCount: 2 }), quick('b', { isPinned: true }), quick('c', { isHidden: true, openCount: 50 }), quick('d', { openCount: 9 })]);
  assert.deepEqual(ranked.map(i => i.id), ['b', 'd', 'a']);
});

test('HTML export writes each item once and keeps hierarchy, projects and metadata', () => {
  const html = exportHtml({ type: 'all' }, data);
  const parsed = NetscapeParser.parse(html);
  assert.equal(parsed.length, data.items.length);
  const back = buildLibraryFromHtml(parsed);
  const compose = back.items.find(i => i.url.includes('android.com'));
  assert.equal(compose.title, 'Compose <Docs> & "more"');
  assert.deepEqual(compose.tags, ['ui', 'kotlin']);
  assert.equal(getPathName(back.collections, compose.collectionId), 'Development Resources / Android Development / Jetpack Compose');
  assert.deepEqual(back.projects.map(p => p.name).sort(), ['Pencilate', 'ReactionCam']);
  assert.equal(back.projectItems.length, 4);
  const des = back.items.find(i => i.design);
  assert.deepEqual([des.design.platform, des.design.creator], ['dribbble', 'Ana']);
  assert.ok(back.projectItems.some(l => l.itemId === des.id && l.customGroup === 'Paywall'));
  assert.equal(back.items.find(i => i.type === 'article').readingStatus, 'reading');
});

test('scoped exports contain only their part', () => {
  const col = NetscapeParser.parse(exportHtml({ type: 'collection', collectionId: 'c_child' }, data));
  assert.deepEqual(col.map(p => p.url), ['https://developer.android.com/compose']);
  assert.equal(previewExport({ type: 'project', projectId: 'p_1' }, data).bookmarks, 2);
  const p2 = scopeLibrary({ type: 'project', projectId: 'p_2' }, data).library;
  assert.deepEqual(p2.projects.map(p => p.id), ['p_2']);
  assert.deepEqual(validateLibrary(p2), []);
  assert.equal(scopeLibrary({ type: 'project', projectId: 'nope' }, data).library.items.length, 0);
});

test('importing HTML twice adds nothing the second time', () => {
  const incoming = () => buildLibraryFromHtml(NetscapeParser.parse(exportHtml({ type: 'all' }, data)));
  const first = planMerge(library(), incoming(), 'skip');
  assert.equal(first.summary.added, 4);
  const after = library(first);
  for (const mode of ['skip', 'fill']) {
    const second = planMerge(after, incoming(), mode);
    assert.equal(second.summary.added, 0);
    assert.deepEqual([second.collections.length, second.projects.length, second.summary.associationsAdded], [0, 0, 0]);
  }
});

test('duplicate modes respect the user\'s edits', () => {
  const mine = library({ items: [item('mine', 'https://example.com/a', { title: 'My title' })] });
  const theirs = library({ items: [item('theirs', 'https://www.example.com/a/?utm_source=x', { title: 'Their title', notes: 'extra' })] });
  assert.equal(planMerge(mine, theirs, 'skip').items.length, 0);
  const [filled] = planMerge(mine, theirs, 'fill').items;
  assert.deepEqual([filled.id, filled.title, filled.notes], ['mine', 'My title', 'extra']);
  assert.equal(planMerge(mine, theirs, 'overwrite').items[0].title, 'Their title');
  assert.equal(planMerge(mine, theirs, 'keep_both').summary.added, 1);
});

test('folder paths ignore browser roots', () => {
  const at = folderPath => resolveCollectionPath({ title: 't', url: 'https://example.com', domain: 'example.com', folderPath, suggestedType: 'bookmark' });
  assert.deepEqual(at(['Bookmarks bar', 'Development Resources', 'Android']), ['Development Resources', 'Android']);
  assert.deepEqual(at(['Bookmarks bar']), []);
});

test('suggestions follow names and habits, and stay quiet when unsure', () => {
  const context = { projects: data.projects, collections: tree, items: data.items, projectItems: data.projectItems };
  const crash = suggest('https://console.firebase.google.com/u/2/project/pencilate-demo/crashlytics/app/android:com.example.pencilate/issues', '', context);
  assert.deepEqual([crash.projects[0].projectId, crash.projects[0].purpose], ['p_1', 'analytics']);
  const unknown = suggest('https://some-obscure-unrecognized-site-xyz.example/page', '', context);
  assert.deepEqual([unknown.collectionId, unknown.projects.length, unknown.confidence], [undefined, 0, 'low']);
  const shot = suggest('https://dribbble.com/shots/99-Timer', '', context);
  assert.equal(shot.title, 'Timer');
  assert.deepEqual([shot.type, shot.design.platform, shot.collectionId], ['bookmark', 'dribbble', 'c_other']);
  const learned = suggest('https://news.example/x', '', { ...context, learnedRules: { 'news.example': { type: 'article', collectionId: 'c_child', updatedAt: 1 } } });
  assert.deepEqual([learned.type, learned.collectionId], ['article', 'c_child']);
});

test('the bookmarklet payload is read safely', () => {
  assert.ok(bookmarkletCode('https://app.example').startsWith('javascript:'));
  const hash = d => '#save=' + encodeURIComponent(JSON.stringify(d));
  const page = readSavedPage(hash({ url: 'https://dribbble.com/shots/1-a', title: 'A by B on Dribbble', image: 'https://cdn.dribbble.com/a.png' }));
  assert.deepEqual([page.title, page.creator, page.platform], ['A', 'B', 'dribbble']);
  assert.equal(readSavedPage(hash({ url: 'javascript:alert(1)' })), undefined);
  assert.equal(readSavedPage(hash({ url: 'https://a.co', image: 'javascript:1' })).image, undefined);
  assert.equal(readSavedPage('#save=%%%'), undefined);
});
