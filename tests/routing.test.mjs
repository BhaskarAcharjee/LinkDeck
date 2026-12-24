import assert from 'node:assert';
import { test } from 'node:test';
import { AccountRepository } from '../src/core/repositories/AccountRepository.ts';
import { GoogleAccountRouter } from '../src/services/routing/GoogleAccountRouter.ts';
import { detectService, getServiceById } from '../src/services/routing/serviceRegistry.ts';
import { UrlNormalizer } from '../src/services/routing/urlNormalizer.ts';

// Mock account profiles
const devAccount = {
  id: 'acc_dev',
  name: 'Developer',
  email: 'dev@gmail.com',
  googleAuthUserIndex: 1,
  avatarColor: '#06B6D4',
  avatarLetter: 'D',
  provider: 'google',
  createdAt: Date.now()
};

const workAccount = {
  id: 'acc_work',
  name: 'Work',
  email: 'work@company.com',
  googleAuthUserIndex: 2,
  avatarColor: '#10B981',
  avatarLetter: 'W',
  provider: 'google',
  createdAt: Date.now()
};

test('Service Detection', () => {
  assert.strictEqual(detectService('https://play.google.com/console')?.id, 'google_play_console');
  assert.strictEqual(detectService('https://console.firebase.google.com/project/demo')?.id, 'firebase_console');
  assert.strictEqual(detectService('https://console.cloud.google.com')?.id, 'google_cloud_console');
  assert.strictEqual(detectService('https://admob.google.com/home')?.id, 'google_admob');
  assert.strictEqual(detectService('https://analytics.google.com/analytics/web/')?.id, 'google_analytics');
  assert.strictEqual(detectService('https://app.revenuecat.com')?.id, 'revenuecat');
  assert.strictEqual(detectService('https://github.com/torvalds/linux')?.id, 'github');
});

test('Google Play Console Routing (GOOGLE_U_PATH)', () => {
  const playDev = GoogleAccountRouter.resolve('https://play.google.com/console', devAccount);
  assert.strictEqual(playDev.strategyApplied, 'GOOGLE_U_PATH');
  assert.ok(playDev.resolvedUrl.includes('/console/u/1'), `Expected /console/u/1, got: ${playDev.resolvedUrl}`);

  const playWorkApp = GoogleAccountRouter.resolve('https://play.google.com/console/developers/app/sample-app', workAccount);
  assert.ok(playWorkApp.resolvedUrl.includes('/console/u/2/developers/app/sample-app'), `Expected /console/u/2/..., got: ${playWorkApp.resolvedUrl}`);
});

test('Firebase Console Routing (GOOGLE_U_PATH)', () => {
  const firebaseDev = GoogleAccountRouter.resolve('https://console.firebase.google.com/project/sample-app-prod', devAccount);
  assert.strictEqual(firebaseDev.strategyApplied, 'GOOGLE_U_PATH');
  assert.ok(firebaseDev.resolvedUrl.includes('/u/1/project/sample-app-prod'), `Expected /u/1/project/sample-app-prod, got: ${firebaseDev.resolvedUrl}`);
});

test('Google Cloud Console & AdMob Routing (GOOGLE_AUTHUSER)', () => {
  const cloudWork = GoogleAccountRouter.resolve('https://console.cloud.google.com/apis/dashboard', workAccount);
  assert.strictEqual(cloudWork.strategyApplied, 'GOOGLE_AUTHUSER');
  assert.ok(cloudWork.resolvedUrl.includes('authuser=2'), `Expected authuser=2, got: ${cloudWork.resolvedUrl}`);

  const admobDev = GoogleAccountRouter.resolve('https://admob.google.com/home', devAccount);
  assert.strictEqual(admobDev.strategyApplied, 'GOOGLE_AUTHUSER');
  assert.ok(admobDev.resolvedUrl.includes('authuser=1'), `Expected authuser=1, got: ${admobDev.resolvedUrl}`);
});

test('Non-Google Direct Routing', () => {
  const revCat = GoogleAccountRouter.resolve('https://app.revenuecat.com/projects/sample-app', devAccount);
  assert.strictEqual(revCat.strategyApplied, 'DIRECT');
  assert.strictEqual(revCat.resolvedUrl, 'https://app.revenuecat.com/projects/sample-app');

  const github = GoogleAccountRouter.resolve('https://github.com/developer/sample-app', devAccount);
  assert.strictEqual(github.strategyApplied, 'DIRECT');
  assert.strictEqual(github.resolvedUrl, 'https://github.com/developer/sample-app');
});

test('URL Normalization & Tracking Stripping', () => {
  const dirtyUrl = 'https://www.example.com/page/?utm_source=twitter&utm_medium=social&fbclid=12345&tab=billing&authuser=1';
  const cleanUrl = UrlNormalizer.clean(dirtyUrl);
  assert.ok(!cleanUrl.includes('utm_source'), 'utm_source should be stripped');
  assert.ok(!cleanUrl.includes('fbclid'), 'fbclid should be stripped');
  assert.ok(cleanUrl.includes('tab=billing'), 'tab=billing should be preserved');
  assert.ok(cleanUrl.includes('authuser=1'), 'authuser=1 should be preserved');
});

test('Google Account URL Auto-Detection', () => {
  const detectedUPath = AccountRepository.detectFromGoogleUrl('https://mail.google.com/mail/u/2/#inbox');
  assert.strictEqual(detectedUPath?.index, 2);

  const detectedAuthUser = AccountRepository.detectFromGoogleUrl('https://console.cloud.google.com/apis/dashboard?authuser=1&project=demo');
  assert.strictEqual(detectedAuthUser?.index, 1);

  const detectedChooser = AccountRepository.detectFromGoogleUrl('https://accounts.google.com/AccountChooser?Email=developer@company.com&continue=https://play.google.com');
  assert.strictEqual(detectedChooser?.email, 'developer@company.com');
  assert.strictEqual(detectedChooser?.index, 0);

  assert.strictEqual(AccountRepository.detectFromGoogleUrl('https://github.com/developer/repo'), null);
});

test('Expanded Service Registry (AI, Dev, Media, Design)', () => {
  assert.strictEqual(detectService('https://chatgpt.com/c/123')?.id, 'chatgpt');
  assert.strictEqual(detectService('https://chat.openai.com/auth/login')?.id, 'chatgpt');
  assert.strictEqual(detectService('https://gemini.google.com/app')?.id, 'gemini');
  assert.strictEqual(detectService('https://claude.ai/chats')?.id, 'claude');
  assert.strictEqual(detectService('https://canva.com/design')?.id, 'canva');
  assert.strictEqual(detectService('https://youtube.com/watch?v=123')?.id, 'youtube');
  assert.strictEqual(detectService('https://studio.youtube.com/channel/123')?.id, 'youtube_studio');
  assert.strictEqual(detectService('https://overleaf.com/project/123')?.id, 'overleaf');
  assert.strictEqual(detectService('https://wakatime.com/dashboard')?.id, 'wakatime');
  assert.strictEqual(getServiceById('chatgpt')?.brandColor, '#10A37F');
});

test('Canonical URL Matching & Account/Param Preservation', () => {
  // Tracking params stripped, same canonical key
  const c1 = UrlNormalizer.canonicalKey('https://example.com/blog/post-1/?utm_source=x&fbclid=123');
  const c2 = UrlNormalizer.canonicalKey('https://www.example.com/blog/post-1');
  assert.strictEqual(c1, c2, 'Canonical key should ignore www., trailing slash, and tracking params');

  // Account routing authuser & /u/X/ preserved as distinct canonical keys
  const fbU1 = UrlNormalizer.canonicalKey('https://console.firebase.google.com/u/1/project/my-app/overview');
  const fbU2 = UrlNormalizer.canonicalKey('https://console.firebase.google.com/u/2/project/my-app/overview');
  assert.notStrictEqual(fbU1, fbU2, 'Different Google /u/X/ account routes must remain distinct');

  const admobA0 = UrlNormalizer.canonicalKey('https://admob.google.com/v2/home?authuser=0&_ga=123');
  const admobA1 = UrlNormalizer.canonicalKey('https://admob.google.com/v2/home?authuser=1');
  assert.notStrictEqual(admobA0, admobA1, 'Different authuser= query params must remain distinct');

  // YouTube video ID v= preserved
  const yt1 = UrlNormalizer.canonicalKey('https://www.youtube.com/watch?v=abc123&feature=share');
  const yt2 = UrlNormalizer.canonicalKey('https://www.youtube.com/watch?v=xyz999');
  assert.notStrictEqual(yt1, yt2, 'Different YouTube video IDs must remain distinct');
});

