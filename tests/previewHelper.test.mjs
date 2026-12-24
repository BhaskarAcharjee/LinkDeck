import assert from 'node:assert';
import { test } from 'node:test';
import { checkUrl, isPublicAddress, readMetadata, robotsAllows } from '../server/previewPlugin.ts';

test('the helper cannot reach this machine or the local network', () => {
  for (const ip of ['127.0.0.1', '10.0.0.4', '192.168.1.1', '172.20.0.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:7f00:1', 'x']) {
    assert.equal(isPublicAddress(ip), false, ip);
  }
  for (const ip of ['8.8.8.8', '2606:4700::1111', '::ffff:8.8.8.8']) assert.equal(isPublicAddress(ip), true, ip);
  for (const url of ['file:///etc/passwd', 'http://127.0.0.1/', 'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://2130706433/', 'https://user:pw@example.com', 'https://example.com:8080', 'nope']) {
    assert.throws(() => checkUrl(url), url);
  }
  assert.equal(checkUrl('https://example.com/a?b=1').href, 'https://example.com/a?b=1');
});

test('robots.txt is followed', () => {
  const robots = 'User-agent: other\nDisallow: /\n\nUser-agent: *\nDisallow: /private\nAllow: /private/ok\nDisallow: /*.pdf$';
  assert.equal(robotsAllows(robots, '/shots/1'), true);
  assert.equal(robotsAllows(robots, '/private/x'), false);
  assert.equal(robotsAllows(robots, '/private/ok/1'), true);
  assert.equal(robotsAllows(robots, '/a.pdf'), false);
  assert.equal(robotsAllows('', '/x'), true);
});

test('share tags are read from a page', () => {
  const meta = readMetadata(`<title>Fallback</title><meta property="og:title" content="A &amp; B"><meta content='/i.png' property='og:image'><meta name="author" content="Ana">`, 'https://x.com/p');
  assert.deepEqual(meta, { title: 'A & B', description: undefined, image: 'https://x.com/i.png', creator: 'Ana' });
});
