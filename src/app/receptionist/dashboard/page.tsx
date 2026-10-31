
'use client';

import { useEffect, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Users,
  Stethoscope,
  Calendar,
} from 'lucide-react';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from '@/components/ui/chart';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Patient, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from "@/hooks/use-toast"
import { format, isWithinInterval, startOfMonth, endOfMonth, startOfWeek, endOfWeek, startOfDay, parseISO, type Interval } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type ChartTimeRange = 'month' | 'week' | 'day';

interface CachedDashboardData {
  totalPatients: number;
  totalDoctors: number;
  upcomingAppointments: number;
  chartData: any[];
  recentAppointments: any[];
  date: string;
}

export default function ReceptionistDashboard() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartTimeRange, setChartTimeRange] = useState<ChartTimeRange>('month');
  const [cachedStats, setCachedStats] = useState<CachedDashboardData | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const cache = localStorage.getItem('receptionist_dashboard_cache');
    if (cache) {
      const parsed = JSON.parse(cache) as CachedDashboardData;
      if (parsed.date === format(new Date(), 'yyyy-MM-dd')) {
        setCachedStats(parsed);
      }
    }
  }, []);

  useEffect(() => {
    setLoading(true);

    const unsubAppointments = onSnapshot(query(collection(db, 'appointment')), (snapshot) => {
        setAppointments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment)));
    }, (error) => {
        console.error("Error fetching appointments:", error);
        toast({ title: "Error", description: "Could not fetch appointments.", variant: "destructive" });
    });

    const unsubPatients = onSnapshot(query(collection(db, 'patient')), (snapshot) => {
        setPatients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient)));
    }, (error) => {
        console.error("Error fetching patients:", error);
        toast({ title: "Error", description: "Could not fetch patients.", variant: "destructive" });
    });

    const unsubDoctors = onSnapshot(query(collection(db, 'doctor')), (snapshot) => {
        setDoctors(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor)));
        setLoading(false);
    }, (error) => {
        console.error("Error fetching doctors:", error);
        toast({ title: "Error", description: "Could not fetch doctors.", variant: "destructive" });
        setLoading(false);
    });

    return () => {
      unsubAppointments();
      unsubPatients();
      unsubDoctors();
    };
  }, [toast]);

  useEffect(() => {
    if (doctors.length > 0 && appointments.length > 0 && patients.length > 0) {
      const now = new Date();
      const recent = appointments
          .sort((a,b) => new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime())
          .slice(0, 5);

      const newCache: CachedDashboardData = {
        totalPatients: patients.length,
        totalDoctors: doctors.length,
        upcomingAppointments: appointments.filter(a => a.status === 'Pending' && new Date(a.appointmentDate) >= new Date()).length,
        chartData: doctors.map(d => ({
          name: d.name.replace('Dr. ', ''),
          appointments: appointments.filter(a => a.doctorId === d.id && a.status === 'Completed' && isWithinInterval(parseISO(a.appointmentDate), { start: startOfMonth(now), end: endOfMonth(now) })).length,
        })),
        recentAppointments: recent.map(r => ({
          id: r.id,
          patientName: r.patientName,
          appointmentDate: r.appointmentDate,
          doctorName: doctors.find(d => d.id === r.doctorId)?.name || 'N/A',
          status: r.status
        })),
        date: format(now, 'yyyy-MM-dd')
      };
      localStorage.setItem('receptionist_dashboard_cache', JSON.stringify(newCache));
    }
  }, [appointments, doctors, patients]);

  const totalPatients = patients.length || cachedStats?.totalPatients || 0;
  const totalDoctors = doctors.length || cachedStats?.totalDoctors || 0;
  const upcomingAppointmentsCount = appointments.length ? appointments.filter(
    (a) => a.status === 'Pending' && new Date(a.appointmentDate) >= new Date()
  ).length : (cachedStats?.upcomingAppointments || 0);
  
  const displayRecentAppointments = appointments.length > 0 
    ? appointments.sort((a,b) => new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime()).slice(0, 5)
    : (cachedStats?.recentAppointments || []);

  const getChartData = () => {
    if (doctors.length === 0 && cachedStats) return cachedStats.chartData;
    
    const now = new Date();
    let interval: Interval;

    switch (chartTimeRange) {
      case 'week':
        interval = { start: startOfWeek(now), end: endOfWeek(now) };
        break;
      case 'day':
        interval = { start: startOfDay(now), end: endOfDay(now) };
        break;
      case 'month':
      default:
        interval = { start: startOfMonth(now), end: endOfMonth(now) };
        break;
    }

    return doctors.map((doctor) => ({
      name: doctor.name.replace('Dr. ', ''),
      appointments: appointments.filter(
        (a) => a.doctorId === doctor.id && a.status === 'Completed' && isWithinInterval(parseISO(a.appointmentDate), interval)
      ).length,
    }));
  };

  const chartData = getChartData();
  
  const chartConfig = {
    appointments: {
      label: 'Completed Appointments',
      color: 'hsl(var(--primary))',
    },
  };

  if (loading && !cachedStats) {
    return (
        <div className="flex flex-col gap-6">
            <div className="flex justify-between items-center">
              <Skeleton className="h-9 w-40" />
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <Card><CardHeader><Skeleton className="h-5 w-3/4" /></CardHeader><CardContent><Skeleton className="h-8 w-1/2" /></CardContent></Card>
                <Card><CardHeader><Skeleton className="h-5 w-3/4" /></CardHeader><CardContent><Skeleton className="h-8 w-1/2" /></CardContent></Card>
                <Card><CardHeader><Skeleton className="h-5 w-3/4" /></CardHeader><CardContent><Skeleton className="h-8 w-1/2" /></CardContent></Card>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
                <Card className="lg:col-span-4"><CardHeader><Skeleton className="h-8 w-1/3" /></CardHeader><CardContent><Skeleton className="h-[300px] w-full" /></CardContent></Card>
                <Card className="lg:col-span-3"><CardHeader><Skeleton className="h-8 w-1/3" /></CardHeader><CardContent><Skeleton className="h-[300px] w-full" /></CardContent></Card>
            </div>
        </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
       <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold tracking-tight">Receptionist Dashboard</h1>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Patients</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalPatients}</div>
            <p className="text-xs text-muted-foreground">{totalPatients > 0 ? '+2 from last month' : 'No data'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Doctors</CardTitle>
            <Stethoscope className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalDoctors}</div>
            <p className="text-xs text-muted-foreground">
              {totalDoctors > 0 ? '+1 from last quarter' : 'No data'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Upcoming Appointments
            </CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{upcomingAppointmentsCount}</div>
            <p className="text-xs text-muted-foreground">{upcomingAppointmentsCount > 0 ? '+5 this week' : 'No upcoming'}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
             <CardTitle>Doctor Performance</CardTitle>
            <CardDescription>
              Number of appointments completed by each doctor.
            </CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <ChartContainer config={chartConfig} className="h-[300px] w-full">
              <BarChart data={chartData} accessibilityLayer>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  tickMargin={10}
                  axisLine={false}
                  tickFormatter={(value) => (value ? value.slice(0, 3) : '')}
                />
                <YAxis />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent />}
                />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar
                  dataKey="appointments"
                  fill="var(--color-appointments)"
                  radius={4}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Recent Appointments</CardTitle>
            <CardDescription>
              A quick look at the most recent appointments.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sr. No.</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Doctor</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayRecentAppointments.length > 0 ? displayRecentAppointments.map((appointment: any, index: number) => {
                  return (
                    <TableRow key={appointment.id}>
                      <TableCell>{index + 1}</TableCell>
                      <TableCell>
                        <div className="font-medium">{appointment.patientName}</div>
                        <div className="text-sm text-muted-foreground">
                          {appointment.appointmentDate}
                        </div>
                      </TableCell>
                      <TableCell>{appointment.doctorName || doctors.find(d => d.id === appointment.doctorId)?.name}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            appointment.status === 'Completed'
                              ? 'default'
                              : appointment.status === 'Pending'
                              ? 'secondary'
                              : 'destructive'
                          }
                          className={appointment.status === 'Completed' ? 'bg-green-500/80 text-white' : ''}
                        >
                          {appointment.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                }) : (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center">No recent appointments.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
