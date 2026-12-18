import { prisma } from '@/lib/db/prisma';
import PostGrid from '@/components/posts/PostGrid';
import CategoryCards from '@/components/posts/CategoryCards';
import HeroStripes from '@/components/ui/HeroStripes';
import Link from 'next/link';

export const revalidate = 60;
export const dynamic = 'force-dynamic';

async function getData() {
  const [latest, trending, featured, mostViewed, categories, forumGroups] = await Promise.all([
    prisma.post.findMany({ where: { status: 'PUBLISHED' }, orderBy: { publishedAt: 'desc' }, take: 12, include: { category: { select: { name: true, slug: true } } } }),
    prisma.post.findMany({ where: { status: 'PUBLISHED' }, orderBy: { clicks: 'desc' }, take: 8, include: { category: { select: { name: true, slug: true } } } }),
    prisma.post.findMany({ where: { status: 'PUBLISHED', isFeatured: true }, orderBy: { publishedAt: 'desc' }, take: 6, include: { category: { select: { name: true, slug: true } } } }),
    prisma.post.findMany({ where: { status: 'PUBLISHED' }, orderBy: { views: 'desc' }, take: 8, include: { category: { select: { name: true, slug: true } } } }),
    prisma.category.findMany({ orderBy: [{ order: 'asc' }, { name: 'asc' }], include: { _count: { select: { posts: { where: { status: 'PUBLISHED' } } } } } }),
    prisma.forumGroup.findMany({
      orderBy: { order: 'asc' },
      include: {
        forums: {
          orderBy: { order: 'asc' },
          include: { _count: { select: { posts: { where: { status: 'PUBLISHED' } } } } },
        },
      },
    }),
  ]);

  // Fetch up to 60 posts for hero - mixed random spread across all content
  const totalPosts = await prisma.post.count({ where: { status: 'PUBLISHED' } });
  const heroSkip = totalPosts > 60 ? Math.floor(Math.random() * (totalPosts - 60)) : 0;
  const heroPosts = await prisma.post.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: { createdAt: 'asc' },
    take: 60,
    skip: heroSkip,
    select: { thumbnailUrl: true },
  });
  // Shuffle them
  for (let i = heroPosts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [heroPosts[i], heroPosts[j]] = [heroPosts[j], heroPosts[i]];
  }

  return { latest, trending, featured, mostViewed, categories, heroPosts, forumGroups };
}

function SectionHead({ title, href }: { title: string; href?: string }) {
  return (
    <div className="section-header">
      <h2 className="section-title">{title}</h2>
      {href && <Link href={href} style={{ fontSize: 13, fontWeight: 700, color: '#00aff0', border: '1.5px solid #00aff0', padding: '6px 18px', borderRadius: 25 }}>View All</Link>}
    </div>
  );
}

export default async function HomePage() {
  const { latest, trending, featured, mostViewed, categories, heroPosts, forumGroups } = await getData();

  return (
    <div style={{ background: '#f7f7f7', minHeight: '100vh' }}>

      {/* Hero */}
      <div style={{ background: '#0a0a14', padding: '80px 20px', overflow: 'hidden', position: 'relative', minHeight: 380 }}>

        {/* Animated stripes background */}
        <HeroStripes posts={heroPosts} />

        {/* Light dark overlay so text stays readable */}
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,10,30,0.45)', zIndex: 1 }} />

        <div style={{ maxWidth: 1200, margin: '0 auto', textAlign: 'center', position: 'relative', zIndex: 2 }}>
          <span style={{ display: 'inline-block', background: 'rgba(139,92,246,0.15)', border: '1px solid rgba(139,92,246,0.4)', color: '#a78bfa', fontSize: 12, fontWeight: 700, padding: '5px 18px', borderRadius: 25, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 20 }}>
            18+ Adult Media Directory
          </span>
          <h1 style={{ fontSize: 'clamp(32px,5vw,58px)', fontWeight: 900, color: '#fff', marginBottom: 16, lineHeight: 1.1 }}>
            <span style={{ background: 'linear-gradient(90deg, #EC4899, #8B5CF6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Leak</span>
            <span style={{ color: '#fff' }}>Fans</span>
          </h1>
          <p style={{ fontSize: 16, color: '#94a3b8', maxWidth: 480, margin: '0 auto 32px', lineHeight: 1.7 }}>
            Discover the hottest trending viral content. Updated daily.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 56 }}>
            <Link href="/trending" className="btn-primary">View Trending</Link>
            <Link href="/latest" className="btn-outline" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }}>Latest Posts</Link>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '44px 20px' }}>

        {/* Categories */}
        {categories.length > 0 && (
          <div style={{ marginBottom: 52 }}>
            <SectionHead title="Browse Categories" />
            <CategoryCards categories={JSON.parse(JSON.stringify(categories))} />
          </div>
        )}

        {featured.length > 0 && (
          <div style={{ marginBottom: 52 }}>
            <SectionHead title="Featured" href="/latest?featured=true" />
            <PostGrid posts={JSON.parse(JSON.stringify(featured))} columns={3} />
          </div>
        )}

        {latest.length > 0 && (
          <div style={{ marginBottom: 52 }}>
            <SectionHead title="Latest Posts" href="/latest" />
            <PostGrid posts={JSON.parse(JSON.stringify(latest))} columns={4} />
          </div>
        )}

        {trending.length > 0 && (
          <div style={{ marginBottom: 52 }}>
            <SectionHead title="Trending Now" href="/trending" />
            <PostGrid posts={JSON.parse(JSON.stringify(trending))} columns={4} />
          </div>
        )}

        {mostViewed.length > 0 && (
          <div style={{ marginBottom: 52 }}>
            <SectionHead title="Most Viewed" />
            <PostGrid posts={JSON.parse(JSON.stringify(mostViewed))} columns={4} />
          </div>
        )}

        {latest.length === 0 && (
          <div style={{ textAlign: 'center', padding: '80px 20px' }}>
            <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#e6f7fe', margin: '0 auto 20px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#00aff0" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: '#111', marginBottom: 8 }}>No Content Yet</h2>
            <p style={{ color: '#999', marginBottom: 24 }}>Check back soon or add content via the admin panel.</p>
            <Link href="/admin/login" className="btn-primary">Admin Login</Link>
          </div>
        )}

        {/* Groups */}
        {forumGroups.length > 0 && (
          <div style={{ marginBottom: 52 }}>
            <SectionHead title="Groups" href="/forums" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {forumGroups.map(group => (
                <div key={group.id} style={{ border: '1px solid #e0e0e0', borderRadius: 12, overflow: 'hidden', background: '#fff' }}>
                  <div style={{ background: 'linear-gradient(135deg,#1a73e8,#0d5fc4)', padding: '11px 18px', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ color: '#ff4444', fontSize: 16 }}>⊗</span>
                    <span style={{ color: '#fff', fontWeight: 800, fontSize: 15 }}>{group.name}</span>
                  </div>
                  {group.forums.length === 0 ? (
                    <div style={{ padding: '16px 20px', fontSize: 13, color: '#aaa' }}>No boards in this group yet.</div>
                  ) : (
                    group.forums.map((forum, i) => (
                      <Link key={forum.id} href={`/forums/${forum.slug}`}
                        style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', borderTop: i === 0 ? 'none' : '1px solid #f0f0f0', textDecoration: 'none', background: 'transparent' }}
                        onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.background = '#f9f9f9'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.background = 'transparent'; }}>
                        <div style={{ width: 54, height: 54, flexShrink: 0, borderRadius: 8, overflow: 'hidden', background: '#f0f0f0', border: '1px solid #e0e0e0' }}>
                          {forum.imageUrl
                            ? <img src={forum.imageUrl} alt={forum.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#bbb" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9h6M9 12h6M9 15h4"/></svg>
                              </div>
                          }
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 15, fontWeight: 700, color: '#1a1a2e', marginBottom: 2 }}>{forum.name}</div>
                          {forum.description && <div style={{ fontSize: 12, color: '#777' }}>{forum.description}</div>}
                        </div>
                        <div style={{ textAlign: 'center', flexShrink: 0, minWidth: 56 }}>
                          <div style={{ fontSize: 16, fontWeight: 800, color: '#111' }}>
                            {forum._count.posts >= 1000 ? `${(forum._count.posts / 1000).toFixed(1)}k` : forum._count.posts}
                          </div>
                          <div style={{ fontSize: 10, color: '#aaa', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>videos</div>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

