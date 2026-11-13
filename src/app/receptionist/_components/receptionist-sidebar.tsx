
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
  Settings,
  Database,
  CreditCard,
  PhoneForwarded,
  DollarSign,
  TestTube,
  Receipt,
  CalendarCheck,
  Download,
  Search,
} from 'lucide-react';
import { Logo } from '@/components/logo';
import Link from 'next/link';

const menuItems = [
  { href: '/receptionist/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/receptionist/doctors', label: 'Doctors', icon: Stethoscope },
  { href: '/receptionist/patients', label: 'Patients', icon: Users },
  { href: '/receptionist/disease-search', label: 'Disease Search', icon: Search },
  { href: '/receptionist/appointments', label: 'Appointments', icon: Calendar },
  { href: '/receptionist/reports', label: 'Patient Reports', icon: FileText },
  { href: '/receptionist/test-reports', label: 'Test Reports', icon: TestTube },
  { href: '/receptionist/allergy-bill', label: 'Allergy Bill', icon: Receipt },
  { href: '/receptionist/feno-bill', label: 'FeNO Bill', icon: Receipt },
  { href: '/receptionist/payments', label: 'Payments', icon: DollarSign },
  { href: '/receptionist/payment-methods', label: 'Payment Methods', icon: CreditCard },
  { href: '/receptionist/datastore', label: 'Data Store', icon: Database },
  { href: '/receptionist/follow-ups', label: 'Phone Calls', icon: PhoneForwarded },
  { href: '/receptionist/follow-up-tracking', label: 'Follow-up Tracking', icon: CalendarCheck },
  { href: '/receptionist/export', label: 'Data Export', icon: Download },
];

export function ReceptionistSidebar() {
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
