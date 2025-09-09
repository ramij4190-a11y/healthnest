
'use client';

import {
  SidebarProvider,
  Sidebar,
  SidebarInset,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { AdminSidebar } from './_components/admin-sidebar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Bell, LogOut } from 'lucide-react';
import Link from 'next/link';
import { useAdminAuth } from '@/hooks/use-auth';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {

  const { loading, userLoggedIn } = useAdminAuth();

  if (loading) {
    return (
       <div className="flex items-center justify-center h-screen">
          <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!userLoggedIn) {
    return null; // The hook will handle the redirect
  }
  
  const handleLogout = () => {
    if(typeof window !== 'undefined') {
        localStorage.removeItem('adminLoggedIn');
    }
  }

  return (
    <SidebarProvider>
      <Sidebar>
        <AdminSidebar />
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 items-center gap-4 border-b bg-card px-4 lg:h-[60px] lg:px-6 sticky top-0 z-10">
            <div className="md:hidden">
                 <SidebarTrigger />
            </div>
            <div className="flex-1">
                {/* Optional: Add search bar here */}
            </div>
            <Button variant="ghost" size="icon" className="rounded-full">
                <Bell className="h-5 w-5" />
                <span className="sr-only">Toggle notifications</span>
            </Button>
            <Button variant="ghost" size="icon" className="rounded-full" asChild>
                <Link href="/" onClick={handleLogout}>
                    <LogOut className="h-5 w-5" />
                    <span className="sr-only">Logout</span>
                </Link>
            </Button>
            <Avatar>
                <AvatarImage src="https://placehold.co/40x40.png" alt="Admin" />
                <AvatarFallback>A</AvatarFallback>
            </Avatar>
        </header>
        <main className="flex-1 p-4 sm:p-6 bg-background/95">
            {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
