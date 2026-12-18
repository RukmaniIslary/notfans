import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';
import { generateShortId } from '@/lib/utils/shortId';
import { PostStatus } from '@prisma/client';

const LPLAYGO_API_KEY = process.env.LPLAYGO_API_KEY || '';

const LULU_DEFAULT_API_HOST = process.env.LULU_API_HOST || 'lplaygo.com';

function getLuluApiBase(host: string) {
  return `https://${host}/api`;
}

function generateSlug(title: string) {
  return (
    title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim().substring(0, 100) || 'post'
  );
}

async function uniqueSlug(base: string) {
  let slug = base;
  let i = 1;
  while (await prisma.post.findUnique({ where: { slug } })) slug = `${base}-${i++}`;
  return slug;
}

function extractFileCode(raw: string): string {
  try {
    const parts = new URL(raw).pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  } catch {
    return raw.trim();
  }
}

function extractHost(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return LULU_DEFAULT_API_HOST;
  }
}

function isLuluUrl(url: string): boolean {
  try { new URL(url); return true; } catch { return false; }
}

function cleanTitle(t: string) {
  return (t || 'Untitled Video')
    .replace(/&#40;/g, '(').replace(/&#41;/g, ')').replace(/&amp;/g, '&').trim();
}

async function fetchFileInfo(fileCode: string, host: string): Promise<{ title: string; thumbnail: string; url: string }> {
  const apiBase = getLuluApiBase(host);
  const res = await fetch(`${apiBase}/file/info?file_code=${fileCode}&key=${LPLAYGO_API_KEY}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`API HTTP ${res.status}`);
  const data = await res.json();
  if (data.status !== 200) throw new Error(data.msg || 'API error');
  const info = Array.isArray(data.result) ? data.result[0] : data.result;
  if (!info) throw new Error('No file info returned');
  const title = cleanTitle(info.file_title || info.title || info.name || '');
  const thumbnail = info.player_img || info.single_img || info.splash_img || info.thumbnail || '';
  if (!thumbnail) throw new Error('No thumbnail in API response');
  return { title, thumbnail, url: `https://${host}/${fileCode}` };
}

function buildPostData(
  title: string, slug: string, thumbnail: string, url: string,
  categoryId: string | null, forumId: string | null,
  status: string
) {
  const pub = (status || 'PUBLISHED') === 'PUBLISHED';
  const postStatus = (status === 'DRAFT' ? PostStatus.DRAFT : PostStatus.PUBLISHED);
  return {
    title,
    slug,
    shortId: generateShortId(),
    thumbnailUrl: thumbnail,
    externalUrl: url,
    categoryId: categoryId || null,
    forumId: forumId || null,
    isFeatured: false,
    status: postStatus,
    publishedAt: pub ? new Date() : null,
    description: null,
  };
}

// ── POST ──
export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!LPLAYGO_API_KEY) return NextResponse.json({ error: 'LPLAYGO_API_KEY not configured in Vercel environment variables.' }, { status: 500 });

  const body = await req.json();
  const { categoryId, forumId, status } = body;

  // Must have either categoryId or forumId
  if (!categoryId && !forumId) {
    return NextResponse.json({ error: 'Select a category or a forum board' }, { status: 400 });
  }

  type FileEntry = { file_code: string; title: string; thumbnail: string; link: string };
  type Result = { url: string; success: boolean; title?: string; error?: string };
  const results: Result[] = [];

  // ── MODE 1: Import All ──
  if (body.importAll) {
    const apiBase = getLuluApiBase(LULU_DEFAULT_API_HOST);
    const allFiles: FileEntry[] = [];
    let page = 1;
    let hasMore = true;

    while (hasMore && allFiles.length < 500) {
      const res = await fetch(`${apiBase}/file/list?key=${LPLAYGO_API_KEY}&per_page=50&page=${page}`, {
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) break;
      const data = await res.json();
      if (data.status !== 200) break;
      const files: FileEntry[] = data.result?.files || [];
      if (!files.length) { hasMore = false; break; }
      allFiles.push(...files);
      hasMore = files.length === 50;
      page++;
    }

    if (!allFiles.length) return NextResponse.json({ error: 'No files found in your account' }, { status: 404 });

    for (const f of allFiles) {
      const url = f.link || `https://lplaygo.com/${f.file_code}`;
      const title = cleanTitle(f.title);
      const thumbnail = f.thumbnail;
      try {
        if (!thumbnail) throw new Error('No thumbnail');
        const existing = await prisma.post.findFirst({ where: { externalUrl: url } });
        if (existing) { results.push({ url, success: false, title, error: 'Already imported' }); continue; }
        const slug = await uniqueSlug(generateSlug(title));
        await prisma.post.create({ data: buildPostData(title, slug, thumbnail, url, categoryId || null, forumId || null, status) });
        results.push({ url, success: true, title });
      } catch (err: unknown) {
        results.push({ url, success: false, title, error: err instanceof Error ? err.message : 'Unknown error' });
      }
    }
  } else {
    // ── MODE 2: URL list ──
    const urls: string[] = body.urls || [];
    if (!urls.length) return NextResponse.json({ error: 'No URLs provided' }, { status: 400 });
    if (urls.length > 100) return NextResponse.json({ error: 'Max 100 URLs at once' }, { status: 400 });

    const entries = urls
      .filter(u => isLuluUrl(u.trim()))
      .map(u => ({ code: extractFileCode(u.trim()), host: extractHost(u.trim()) }))
      .filter(e => e.code);

    if (!entries.length) return NextResponse.json({ error: 'No valid URLs found' }, { status: 400 });

    for (const { code, host } of entries) {
      try {
        const { title, thumbnail, url } = await fetchFileInfo(code, host);
        const existing = await prisma.post.findFirst({ where: { externalUrl: url } });
        if (existing) { results.push({ url, success: false, title, error: 'Already imported' }); continue; }
        const slug = await uniqueSlug(generateSlug(title));
        await prisma.post.create({ data: buildPostData(title, slug, thumbnail, url, categoryId || null, forumId || null, status) });
        results.push({ url, success: true, title });
      } catch (err: unknown) {
        results.push({ url: `${host}/${code}`, success: false, error: err instanceof Error ? err.message : 'Unknown error' });
      }
    }
  }

  const succeeded = results.filter(r => r.success).length;
  if (succeeded > 0) {
    // Update forum postCount if importing to forum
    if (forumId) {
      await prisma.forum.update({
        where: { id: forumId },
        data: { postCount: { increment: succeeded } },
      });
    }
    await prisma.adminActivityLog.create({
      data: { adminId: session.adminId, action: 'BULK_CREATE_POSTS', details: `LuluStream import: ${succeeded}/${results.length} posts created` },
    });
  }
  return NextResponse.json({ results, succeeded, failed: results.length - succeeded, total: results.length });
}

// ── GET: check API key status ──
export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!LPLAYGO_API_KEY) return NextResponse.json({ configured: false, error: 'LPLAYGO_API_KEY not set' });

  try {
    const apiBase = getLuluApiBase(LULU_DEFAULT_API_HOST);
    const res = await fetch(`${apiBase}/account/info?key=${LPLAYGO_API_KEY}`, { signal: AbortSignal.timeout(8000) });
    const data = await res.json();
    if (data.status !== 200) return NextResponse.json({ configured: true, valid: false, error: data.msg });

    const listRes = await fetch(`${apiBase}/file/list?key=${LPLAYGO_API_KEY}&per_page=1&page=1`, { signal: AbortSignal.timeout(8000) });
    const listData = await listRes.json();
    const filesTotal = listData.result?.results_total || 0;

    return NextResponse.json({ configured: true, valid: true, email: data.result?.email, filesTotal, host: LULU_DEFAULT_API_HOST });
  } catch {
    return NextResponse.json({ configured: true, valid: false, error: 'Could not reach LuluStream API' });
  }
}
