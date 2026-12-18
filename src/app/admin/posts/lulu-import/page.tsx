import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import AdminSidebar from '@/components/admin/AdminSidebar';
import LuluImportClient from './LuluImportClient';

export default async function LuluImportPage() {
  const session = await getSession();
  if (!session) redirect('/admin/login');

  const [categories, forumGroups] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ order: 'asc' }, { name: 'asc' }] }),
    prisma.forumGroup.findMany({
      orderBy: { order: 'asc' },
      include: { forums: { orderBy: { order: 'asc' } } },
    }),
  ]);

  return (
    <div style={{ background: '#f8f9fa', minHeight: '100vh' }}>
      <AdminSidebar />
      <main style={{ marginLeft: 220, padding: '32px 28px' }} className="admin-main">
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: 24, fontWeight: 900, color: '#1a1a2e', marginBottom: 6 }}>
            LuluStream Import
          </h1>
          <p style={{ fontSize: 14, color: '#888' }}>
            Paste LuluStream URLs — titles and thumbnails are fetched automatically.
          </p>
        </div>
        <LuluImportClient
          categories={JSON.parse(JSON.stringify(categories))}
          forumGroups={JSON.parse(JSON.stringify(forumGroups))}
        />
      </main>
      <style>{`@media (max-width: 768px) { .admin-main { margin-left: 0 !important; padding-top: 72px !important; } }`}</style>
    </div>
  );
}
