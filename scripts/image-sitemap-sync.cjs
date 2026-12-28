'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ORIGIN = 'https://playpoint-sim.com';
const IMAGE_NS = 'http://www.google.com/schemas/sitemap-image/1.1';
// Editorial illustrations and evidence only, not site chrome, logos, cards or social previews.
const EDITORIAL_IMAGE = /^\/(?:articles\/(?:field-photos|images)\/[a-z0-9_./-]+|images\/guides\/[a-z0-9_./-]+|images\/calculation-flow-[a-z0-9-]+)\.(?:avif|gif|jpe?g|png|svg|webp)$/i;

function attributes(tag) {
  const result = new Map();
  for (const m of tag.matchAll(/\s+([a-z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/gi)) {
    const key = m[1].toLowerCase();
    if (!result.has(key)) result.set(key, m[2] ?? m[3] ?? m[4] ?? '');
  }
  return result;
}

// Scan the original source rather than deleting substrings and accidentally
// joining text into a tag. Consume quoted attributes and raw-text blocks as units.
function collectTags(html) {
  const result = { img: [], link: [], meta: [] };
  let templateDepth = 0;
  const tokens = /<!--[\s\S]*?(?:-->|$)|<(script|style|noscript|textarea|title|xmp|iframe|noembed|noframes)(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?(?:<\/\1\s*>|$)|<(\/?)([a-z][\w:-]*)(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
  for (const token of html.matchAll(tokens)) {
    if (!token[3]) continue;
    const tag = token[3].toLowerCase();
    const closing = token[2] === '/';
    if (tag === 'template') {
      templateDepth = Math.max(0, templateDepth + (closing ? -1 : 1));
      continue;
    }
    if (!templateDepth && !closing && Object.hasOwn(result, tag)) result[tag].push(attributes(token[0]));
  }
  return result;
}

function editorialImages(html, pageUrl) {
  const tags = collectTags(html);
  const images = new Set();
  for (const attrs of tags.img) {
    if (!attrs.get('src') || !attrs.get('alt')?.trim() || attrs.has('hidden') || attrs.get('aria-hidden') === 'true') continue;
    let image;
    try { image = new URL(attrs.get('src'), pageUrl); } catch { continue; }
    if (image.origin !== ORIGIN || image.search || image.hash || !EDITORIAL_IMAGE.test(image.pathname)) continue;
    images.add(image.href);
  }
  if (images.size) {
    const canonicals = tags.link.filter(a => a.get('rel')?.toLowerCase() === 'canonical');
    const noindex = tags.meta.some(a =>
      ['robots', 'googlebot'].includes(a.get('name')?.toLowerCase()) &&
      /(?:^|[\s,])(?:noindex|none)(?:$|[\s,])/i.test(a.get('content') || ''));
    if (canonicals.length !== 1 || canonicals[0].get('href') !== pageUrl || noindex) {
      throw new Error('Image sitemap: page must be its own indexable canonical: ' + pageUrl);
    }
  }
  return [...images];
}

function xmlEscape(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function addImageEntries(xml, imagesForPage) {
  // Regenerate the extension from current HTML every time, including removals.
  const clean = xml.replace(/\r?\n[ \t]*<image:image>[\s\S]*?<\/image:image>/g, '')
    .replace(/ xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/g, '');
  let pages = 0, references = 0;
  const unique = new Set();
  const next = clean.replace(/<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g, (entry, pageUrl) => {
    const images = imagesForPage(pageUrl);
    if (!images.length) return entry;
    if (images.length > 1000) throw new Error('Image sitemap: limit exceeded at ' + pageUrl);
    pages++;
    references += images.length;
    for (const image of images) unique.add(image);
    const lines = images.map(image => '    <image:image>\n      <image:loc>' + xmlEscape(image) + '</image:loc>\n    </image:image>').join('\n');
    return entry.replace(/\s*<\/url>$/, '\n' + lines + '\n  </url>');
  });
  return {
    xml: pages ? next.replace(/<urlset\b([^>]*)>/, '<urlset$1 xmlns:image="' + IMAGE_NS + '">') : next,
    pages, references, uniqueImages: [...unique]
  };
}

function submittedSitemapFiles(rootDir) {
  const robots = fs.readFileSync(path.join(rootDir, 'robots.txt'), 'utf8');
  return [...robots.matchAll(/^Sitemap:\s*(\S+)\s*$/gmi)].map(m => {
    const map = new URL(m[1]);
    if (map.origin !== ORIGIN || !/^\/sitemap(?:-intl-[a-z0-9-]+)?\.xml$/.test(map.pathname) || map.search || map.hash) {
      throw new Error('Image sitemap: unexpected submitted sitemap ' + map.href);
    }
    return map.pathname.slice(1);
  });
}

function syncSubmittedImageSitemaps(rootDir) {
  const allImages = new Set();
  const stats = { sitemaps: 0, changed: 0, pages: 0, references: 0, unique: 0 };
  for (const file of submittedSitemapFiles(rootDir)) {
    const sitemapPath = path.join(rootDir, file);
    const original = fs.readFileSync(sitemapPath, 'utf8');
    const result = addImageEntries(original, page => {
      const u = new URL(page);
      if (u.origin !== ORIGIN || u.search || u.hash) throw new Error('Image sitemap: invalid page ' + page);
      const file = u.pathname.slice(1) + (u.pathname.endsWith('/') ? 'index.html' : '');
      const html = fs.readFileSync(path.join(rootDir, file), 'utf8');
      const images = editorialImages(html, page);
      for (const image of images) {
        const asset = path.join(rootDir, new URL(image).pathname.slice(1));
        if (!fs.existsSync(asset) || !fs.statSync(asset).isFile()) throw new Error('Image sitemap: missing image ' + image);
      }
      return images;
    });
    stats.sitemaps++;
    stats.pages += result.pages;
    stats.references += result.references;
    result.uniqueImages.forEach(image => allImages.add(image));
    if (original !== result.xml) {
      fs.writeFileSync(sitemapPath, result.xml, 'utf8');
      stats.changed++;
    }
  }
  stats.unique = allImages.size;
  return stats;
}

module.exports = { editorialImages, addImageEntries, submittedSitemapFiles, syncSubmittedImageSitemaps };
