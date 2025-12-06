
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
import { Button } from '@/components/ui/button';
import {
  Users,
  Stethoscope,
  Calendar,
  IndianRupee,
  BarChart2,
  Database,
  Download,
} from 'lucide-react';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from '@/components/ui/chart';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { collection, getDocs, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Patient, Doctor, PatientReport } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { seedDatabase } from '@/lib/seed';
import { useToast } from "@/hooks/use-toast"
import { format, isWithinInterval, startOfMonth, endOfMonth, startOfWeek, endOfWeek, startOfDay, endOfDay, parseISO, isToday } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type ChartTimeRange = 'month' | 'week' | 'day';

export default function AdminDashboard() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [reports, setReports] = useState<PatientReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [monthlyIncome, setMonthlyIncome] = useState(0);
  const [todaysIncome, setTodaysIncome] = useState(0);
  const [chartTimeRange, setChartTimeRange] = useState<ChartTimeRange>('month');
  const { toast } = useToast();

  useEffect(() => {
    setLoading(true);
    try {
      const unsubAppointments = onSnapshot(query(collection(db, 'appointment')), (snapshot) => {
          const appointmentsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
          setAppointments(appointmentsData);
          calculateIncome(appointmentsData, doctors);
      });
      const unsubPatients = onSnapshot(query(collection(db, 'patient')), (snapshot) => {
          setPatients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient)));
      });
      const unsubDoctors = onSnapshot(query(collection(db, 'doctor')), (snapshot) => {
          const doctorsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor));
          setDoctors(doctorsData);
          calculateIncome(appointments, doctorsData);
      });
       const unsubReports = onSnapshot(query(collection(db, 'patientreport')), (snapshot) => {
          setReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PatientReport)));
      });

      setLoading(false);

      return () => {
          unsubAppointments();
          unsubPatients();
          unsubDoctors();
          unsubReports();
      }
    } catch (error) {
      console.error('Error fetching data:', error);
       toast({
        title: "Error",
        description: "Failed to fetch data from the database.",
        variant: "destructive",
      });
      setLoading(false);
    }
  }, [toast, appointments, doctors]);

  const calculateIncome = (currentAppointments: Appointment[], currentDoctors: Doctor[]) => {
      if (currentAppointments.length === 0 || currentDoctors.length === 0) return;
      const currentMonth = new Date();

      const completedAppointments = currentAppointments.filter(app => app.status === 'Completed');
      
      const completedThisMonth = completedAppointments.filter(app => 
        isWithinInterval(parseISO(app.appointmentDate), { start: startOfMonth(currentMonth), end: endOfMonth(currentMonth) })
      );
      
      const completedToday = completedAppointments.filter(app => isToday(parseISO(app.appointmentDate)));

      let monthIncome = 0;
      completedThisMonth.forEach(app => {
        const doctor = currentDoctors.find(d => d.id === app.doctorId);
        if (doctor) {
          monthIncome += doctor.clinicShare || 0;
        }
      });
      setMonthlyIncome(monthIncome);

      let todayIncome = 0;
      completedToday.forEach(app => {
        const doctor = currentDoctors.find(d => d.id === app.doctorId);
        if(doctor) {
            todayIncome += doctor.clinicShare || 0;
        }
      });
      setTodaysIncome(todayIncome);
  }


  const handleSeedDatabase = async () => {
    setIsSeeding(true);
    try {
      await seedDatabase(db);
      toast({
        title: "Success",
        description: "Database has been seeded with dummy data.",
      });
    } catch (error) {
      console.error('Error seeding database:', error);
      toast({
        title: "Error",
        description: "Failed to seed the database.",
        variant: "destructive",
      });
    } finally {
      setIsSeeding(false);
    }
  };
  
  const handleExportData = () => {
    setIsExporting(true);
    try {
        const dataToExport = reports.map(report => {
            const patient = patients.find(p => p.id === report.patientId);
            return {
                patientName: patient?.name || 'N/A',
                patientPhone: patient?.phone || 'N/A',
                patientAge: patient?.age || 'N/A',
                patientGender: patient?.gender || 'N/A',
                reportDate: report.submittedDate,
                complaintAndHistory: report.complaintNextPastHistory?.replace(/\n/g, ' ') || '',
            };
        });

        const csvContent = [
            '"Patient Name","Phone","Age","Gender","Report Date","Complaint and Past History"',
            ...dataToExport.map(item => 
                `"${item.patientName}","${item.patientPhone}","${item.patientAge}","${item.patientGender}","${item.reportDate}","${item.complaintAndHistory}"`
            )
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `patient_history_export_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        toast({ title: "Success", description: "Patient history data has been exported." });

    } catch (error) {
        console.error("Export error:", error);
        toast({ title: "Error", description: "Failed to export data.", variant: "destructive" });
    } finally {
        setIsExporting(false);
    }
  }

  const totalPatients = patients.length;
  const totalDoctors = doctors.length;
  const upcomingAppointments = appointments.filter(
    (a) => a.status === 'Pending' && new Date(a.appointmentDate) >= new Date()
  ).length;
  
  const recentAppointments = appointments
    .sort((a,b) => new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime())
    .slice(0, 5);

  const getChartData = () => {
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
  
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };

  if (loading) {
    return (
        <div className="flex flex-col gap-6">
            <div className="flex justify-between items-center">
              <Skeleton className="h-9 w-40" />
              <Skeleton className="h-10 w-44" />
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                <Card><CardHeader><Skeleton className="h-5 w-3/4" /></CardHeader><CardContent><Skeleton className="h-8 w-1/2" /></CardContent></Card>
                <Card><CardHeader><Skeleton className="h-5 w-3/4" /></CardHeader><CardContent><Skeleton className="h-8 w-1/2" /></CardContent></Card>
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
        <h1 className="text-2xl font-bold tracking-tight">Admin Dashboard</h1>
        <div className="flex gap-2">
            <Button onClick={handleExportData} disabled={isExporting}>
              <Download className="mr-2 h-4 w-4" />
              {isExporting ? 'Exporting...' : 'Export Patient History'}
            </Button>
            <Button onClick={handleSeedDatabase} disabled={isSeeding}>
              <Database className="mr-2 h-4 w-4" />
              {isSeeding ? 'Seeding...' : 'Seed Database'}
            </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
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
            <div className="text-2xl font-bold">{upcomingAppointments}</div>
            <p className="text-xs text-muted-foreground">{upcomingAppointments > 0 ? '+5 this week' : 'No upcoming'}</p>
          </CardContent>
        </Card>
         <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Today's Income
            </CardTitle>
            <IndianRupee className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(todaysIncome)}</div>
            <p className="text-xs text-muted-foreground">Clinic's share from today.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              This Month's Income
            </CardTitle>
            <IndianRupee className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(monthlyIncome)}</div>
            <p className="text-xs text-muted-foreground">Clinic's share from completed appointments.</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <BarChart2 className="h-5 w-5" />
                <CardTitle>Doctor Performance</CardTitle>
              </div>
               <Select value={chartTimeRange} onValueChange={(value: ChartTimeRange) => setChartTimeRange(value)}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Select range" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="month">This Month</SelectItem>
                  <SelectItem value="week">This Week</SelectItem>
                  <SelectItem value="day">Today</SelectItem>
                </SelectContent>
              </Select>
            </div>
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
                {recentAppointments.length > 0 ? recentAppointments.map((appointment, index) => {
                  const patient = patients.find(
                    (p) => p.id === appointment.patientId
                  );
                  const doctor = doctors.find(
                    (d) => d.id === appointment.doctorId
                  );
                  return (
                    <TableRow key={appointment.id}>
                      <TableCell>{index + 1}</TableCell>
                      <TableCell>
                        <div className="font-medium">{patient?.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {appointment.appointmentDate}
                        </div>
                      </TableCell>
                      <TableCell>{doctor?.name}</TableCell>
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
