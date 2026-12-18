import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { prisma } from '@/lib/db/prisma';
import PostGrid from '@/components/posts/PostGrid';

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

const PAGE_SIZE = 24;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const forum = await prisma.forum.findUnique({ where: { slug } });
  if (!forum) return { title: 'Not Found' };
  return { title: `${forum.name} – LeakFans`, description: forum.description || `Watch ${forum.name} videos` };
}

export default async function ForumBoardPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { page: p } = await searchParams;
  const page = Math.max(1, parseInt(p || '1'));

  const forum = await prisma.forum.findUnique({
    where: { slug },
    include: { group: true },
  });
  if (!forum) notFound();

  const [posts, total] = await Promise.all([
    prisma.post.findMany({
      where: { forumId: forum.id, status: 'PUBLISHED' },
      orderBy: { publishedAt: 'desc' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { category: { select: { name: true, slug: true } } },
    }),
    prisma.post.count({ where: { forumId: forum.id, status: 'PUBLISHED' } }),
  ]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div style={{ background: '#f7f7f7', minHeight: '100vh' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 20px 60px' }}>

        {/* Breadcrumb */}
        <nav style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#999', marginBottom: 24, flexWrap: 'wrap' }}>
          <Link href="/" style={{ color: '#8B5CF6', fontWeight: 600 }}>Home</Link>
          <span>›</span>
          <Link href="/forums" style={{ color: '#8B5CF6', fontWeight: 600 }}>Groups</Link>
          <span>›</span>
          <span style={{ color: '#333' }}>{forum.name}</span>
        </nav>

        {/* Header */}
        <div style={{ background: 'linear-gradient(135deg,#1a73e8,#0d5fc4)', borderRadius: 14, padding: '24px 28px', marginBottom: 32, display: 'flex', alignItems: 'center', gap: 18 }}>
          {forum.imageUrl && (
            <img src={forum.imageUrl} alt={forum.name} style={{ width: 64, height: 64, borderRadius: 10, objectFit: 'cover', flexShrink: 0, border: '2px solid rgba(255,255,255,0.3)' }} />
          )}
          <div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>{forum.group.name}</div>
            <h1 style={{ fontSize: 24, fontWeight: 900, color: '#fff', marginBottom: 4 }}>{forum.name}</h1>
            {forum.description && <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.8)', margin: 0 }}>{forum.description}</p>}
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 6 }}>{total.toLocaleString()} videos</div>
          </div>
        </div>

        {/* Videos */}
        {posts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 20px', color: '#aaa' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🎬</div>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#555', marginBottom: 8 }}>No videos yet</h2>
            <p style={{ fontSize: 14 }}>Import videos to this forum board from the admin panel.</p>
          </div>
        ) : (
          <PostGrid posts={JSON.parse(JSON.stringify(posts))} columns={4} />
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 36 }}>
            {page > 1 && (
              <Link href={`/forums/${slug}?page=${page - 1}`}
                style={{ padding: '9px 20px', borderRadius: 8, border: '1.5px solid #e0e0e0', fontSize: 13, fontWeight: 600, color: '#555', background: '#fff' }}>
                Previous
              </Link>
            )}
            <span style={{ padding: '9px 16px', fontSize: 13, color: '#999' }}>Page {page} of {totalPages}</span>
            {page < totalPages && (
              <Link href={`/forums/${slug}?page=${page + 1}`}
                style={{ padding: '9px 20px', borderRadius: 8, border: '1.5px solid #e0e0e0', fontSize: 13, fontWeight: 600, color: '#555', background: '#fff' }}>
                Next
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
