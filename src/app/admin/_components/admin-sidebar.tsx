
'use client';

import { usePathname } from 'next/navigation';
import {
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
} from '@/components/ui/sidebar';
import {
  LayoutDashboard,
  Stethoscope,
  Users,
  Calendar,
  FileText,
  DollarSign,
  Settings,
  Database,
  CreditCard,
  PhoneForwarded,
  CalendarCheck,
  ClipboardList,
  LineChart,
  TestTube,
  Receipt,
  Download,
  Search,
} from 'lucide-react';
import { Logo } from '@/components/logo';
import Link from 'next/link';

const menuItems = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/doctors', label: 'Doctors', icon: Stethoscope },
  { href: '/admin/patients', label: 'Patients', icon: Users },
  { href: '/admin/disease-search', label: 'Disease Search', icon: Search },
  { href: '/admin/appointments', label: 'Appointments', icon: Calendar },
  { href: '/admin/reports', label: 'Patient Reports', icon: FileText },
  { href: '/admin/test-reports', label: 'Test Reports', icon: TestTube },
  { href: '/admin/allergy-bill', label: 'Allergy Bill', icon: Receipt },
  { href: '/admin/feno-bill', label: 'FeNO Bill', icon: Receipt },
  { href: '/admin/payments', label: 'Payments', icon: DollarSign },
  { href: '/admin/payment-methods', label: 'Payment Methods', icon: CreditCard },
  { href: '/admin/clinic-performance', label: 'Clinic Performance', icon: LineChart },
  { href: '/admin/datastore', label: 'Data Store', icon: Database },
  { href: '/admin/follow-ups', label: 'Phone Calls', icon: PhoneForwarded },
  { href: '/admin/follow-up-tracking', label: 'Follow-up Tracking', icon: CalendarCheck },
  { href: '/admin/receptionist-activity', label: 'Receptionist Activity', icon: ClipboardList },
  { href: '/admin/export', label: 'Data Export', icon: Download },
];

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <>
      <SidebarHeader>
        <div className="flex items-center gap-2">
          <Logo />
          <span className="text-xl font-semibold">Health Nest Bardhaman</span>
        </div>
      </SidebarHeader>
      <SidebarContent className="p-2">
        <SidebarMenu>
          {menuItems.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                asChild
                isActive={pathname === item.href}
                tooltip={{ children: item.label }}
              >
                <Link href={item.href}>
                  <item.icon />
                  <span>{item.label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter className="p-2">
        <SidebarMenu>
            <SidebarMenuItem>
                <SidebarMenuButton tooltip={{ children: 'Settings' }}>
                    <Settings />
                    <span>Settings</span>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  );
}
