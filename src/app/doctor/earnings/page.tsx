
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
import { DollarSign, CheckCircle2, TrendingDown, TrendingUp, CalendarDays, Hourglass } from 'lucide-react';
import { collection, onSnapshot, query, where, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor, DoctorPayment } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { format, parseISO, startOfMonth, endOfMonth, isValid, startOfWeek, startOfDay, endOfDay, endOfWeek, isWithinInterval } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';

type TimeRangePreset = 'today' | 'week' | 'month' | 'custom';

export default function DoctorEarningsPage() {
  const [loggedInDoctorId, setLoggedInDoctorId] = useState<string | null>(null);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);
  const [allPayments, setAllPayments] = useState<DoctorPayment[]>([]);
  
  const [loading, setLoading] = useState(true);
  
  // State for filtered data
  const [totalCompleted, setTotalCompleted] = useState(0);
  const [unpaidCount, setUnpaidCount] = useState(0);
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [totalPaid, setTotalPaid] = useState(0);
  const [totalDue, setTotalDue] = useState(0);
  const [paymentHistory, setPaymentHistory] = useState<DoctorPayment[]>([]);
  const [monthlyEarnings, setMonthlyEarnings] = useState(0);
  
  // State for filters
  const [timeRangePreset, setTimeRangePreset] = useState<TimeRangePreset>('month');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [dateRange, setDateRange] = useState<{ start: Date; end: Date } | null>(null);


  useEffect(() => {
    if (typeof window !== 'undefined') {
        const storedDoctorId = localStorage.getItem('loggedInDoctorId');
        if (storedDoctorId) {
            setLoggedInDoctorId(storedDoctorId);
        } else {
            setLoading(false);
        }
    }
  }, []);
  
  useEffect(() => {
    const now = new Date();
    let start, end;

    switch (timeRangePreset) {
      case 'today':
        start = startOfDay(now);
        end = endOfDay(now);
        break;
      case 'week':
        start = startOfWeek(now);
        end = endOfWeek(now);
        break;
      case 'custom':
        const parsedStart = customStartDate ? startOfDay(parseISO(customStartDate)) : null;
        const parsedEnd = customEndDate ? endOfDay(parseISO(customEndDate)) : null;
        if (parsedStart && parsedEnd && isValid(parsedStart) && isValid(parsedEnd)) {
            start = parsedStart;
            end = parsedEnd;
        } else {
            setDateRange(null);
            return;
        }
        break;
      case 'month':
      default:
        start = startOfMonth(now);
        end = endOfMonth(now);
        break;
    }
    setDateRange({ start, end });
  }, [timeRangePreset, customStartDate, customEndDate]);


  useEffect(() => {
    if (!loggedInDoctorId) {
      return;
    }

    setLoading(true);

    const unsubDoctor = onSnapshot(doc(db, "doctor", loggedInDoctorId), (docSnap) => {
        if(docSnap.exists()){
            setDoctor({ id: docSnap.id, ...docSnap.data() } as Doctor);
        }
    });

    const appointmentsQuery = query(
        collection(db, 'appointment'),
        where('doctorId', '==', loggedInDoctorId)
    );

    const unsubAppointments = onSnapshot(appointmentsQuery, (snapshot) => {
        setAllAppointments(snapshot.docs.map(doc => doc.data() as Appointment));
    });

    const paymentsQuery = query(
        collection(db, 'doctor_payments'),
        where('doctorId', '==', loggedInDoctorId)
    );

    const unsubPayments = onSnapshot(paymentsQuery, (snapshot) => {
        setAllPayments(snapshot.docs.map(doc => ({id: doc.id, ...doc.data() } as DoctorPayment)));
        setLoading(false); // Data is ready to be processed
    });
    
    return () => {
        unsubDoctor();
        unsubAppointments();
        unsubPayments();
    }

  }, [loggedInDoctorId]);

  useEffect(() => {
    if (loading || !dateRange || !doctor) return;

    // Filter appointments by date range
    const rangeAppointments = allAppointments.filter(app => {
        const appDate = parseISO(app.appointmentDate);
        return isValid(appDate) && isWithinInterval(appDate, dateRange);
    });

    // Filter payments by date range
    const rangePayments = allPayments.filter(p => {
        const paymentDate = parseISO(p.date);
        return isValid(paymentDate) && isWithinInterval(paymentDate, dateRange);
    });

    const completedPaidAppointments = rangeAppointments.filter(app => app.status === 'Completed' && app.paymentStatus === 'Paid' && app.paymentMethod !== 'Free');

    const calculatedTotalEarnings = completedPaidAppointments.reduce((acc, app) => {
        const hasManualFee = app.manualFee !== null && app.manualFee !== undefined;
        const doctorEarning = hasManualFee 
            ? app.manualFee! - (doctor.clinicShare || 0)
            : (doctor.fees || 0);
        return acc + doctorEarning;
    }, 0);
    
    const calculatedUnpaidCount = rangeAppointments.filter(app => app.paymentStatus === 'Unpaid').length;

    const calculatedTotalPaid = rangePayments.reduce((acc, p) => acc + p.amountPaid, 0);

    setTotalCompleted(completedPaidAppointments.length);
    setUnpaidCount(calculatedUnpaidCount);
    setTotalEarnings(calculatedTotalEarnings);
    setTotalPaid(calculatedTotalPaid);
    setTotalDue(calculatedTotalEarnings - calculatedTotalPaid);

    // Calculate this month's earnings
    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);
    const thisMonthAppointments = allAppointments.filter(app => {
        const appDate = parseISO(app.appointmentDate);
        return app.status === 'Completed' && app.paymentStatus === 'Paid' && app.paymentMethod !== 'Free' && isValid(appDate) && isWithinInterval(appDate, { start: monthStart, end: monthEnd });
    });
    const thisMonthEarnings = thisMonthAppointments.reduce((acc, app) => {
         const hasManualFee = app.manualFee !== null && app.manualFee !== undefined;
        const doctorEarning = hasManualFee 
            ? app.manualFee! - (doctor.clinicShare || 0)
            : (doctor.fees || 0);
        return acc + doctorEarning;
    }, 0);
    setMonthlyEarnings(thisMonthEarnings);


    // Update payment history based on all-time payments
    const sortedAllTimePayments = allPayments.sort((a, b) => parseISO(b.date).getTime() - parseISO(a.date).getTime());
    setPaymentHistory(sortedAllTimePayments);

  }, [dateRange, allAppointments, allPayments, doctor, loading]);


  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount || 0);
  };
  
   const getRangeTitle = () => {
    switch (timeRangePreset) {
      case 'today': return 'for Today';
      case 'week': return 'for This Week';
      case 'month': return 'for This Month';
      case 'custom':
        if (customStartDate && customEndDate) {
            const start = format(parseISO(customStartDate), 'dd/MM');
            const end = format(parseISO(customEndDate), 'dd/MM');
            return `from ${start} to ${end}`;
        }
        return 'for Custom Range';
      default: return 'for This Month';
    }
  }


  if (loading) {
    return (
        <div className="flex flex-col gap-6">
            <Card>
                <CardHeader>
                    <Skeleton className="h-8 w-1/4" />
                    <Skeleton className="h-4 w-1/2" />
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                    <Skeleton className="h-28 w-full" />
                    <Skeleton className="h-28 w-full" />
                    <Skeleton className="h-28 w-full" />
                    <Skeleton className="h-28 w-full" />
                    <Skeleton className="h-28 w-full" />
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <Skeleton className="h-8 w-1/3" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-40 w-full" />
                </CardContent>
            </Card>
        </div>
    );
  }
  
  if (!loggedInDoctorId) {
    return null;
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
              <div>
                <CardTitle>My Earnings</CardTitle>
                <CardDescription>
                  A summary of your earnings and payments from the clinic.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                  <Select value={timeRangePreset} onValueChange={(value) => setTimeRangePreset(value as TimeRangePreset)}>
                      <SelectTrigger className="w-full sm:w-[150px]">
                          <SelectValue placeholder="Select Range" />
                      </SelectTrigger>
                      <SelectContent>
                          <SelectItem value="today">Today</SelectItem>
                          <SelectItem value="week">This Week</SelectItem>
                          <SelectItem value="month">This Month</SelectItem>
                          <SelectItem value="custom">Custom</SelectItem>
                      </SelectContent>
                  </Select>
                  {timeRangePreset === 'custom' && (
                      <>
                        <Input 
                          type="date"
                          value={customStartDate}
                          onChange={(e) => setCustomStartDate(e.target.value)}
                          className="w-full sm:w-auto"
                        />
                        <Input 
                          type="date"
                          value={customEndDate}
                          onChange={(e) => setCustomEndDate(e.target.value)}
                          className="w-full sm:w-auto"
                        />
                      </>
                  )}
              </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Patients Treated</CardTitle>
                    <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{totalCompleted}</div>
                    <p className="text-xs text-muted-foreground">Paid & completed appointments</p>
                </CardContent>
            </Card>
             <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Unpaid Appointments</CardTitle>
                    <Hourglass className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{unpaidCount}</div>
                    <p className="text-xs text-muted-foreground">Appointments awaiting payment</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">This Month's Earnings</CardTitle>
                    <CalendarDays className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{formatCurrency(monthlyEarnings)}</div>
                    <p className="text-xs text-muted-foreground">Net earnings for {format(new Date(), 'MMMM')}</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Net Earnings</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{formatCurrency(totalEarnings)}</div>
                     <p className="text-xs text-muted-foreground">Net earnings {getRangeTitle()}</p>
                </CardContent>
            </Card>
             <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Amount Due</CardTitle>
                    <TrendingDown className="h-4 w-4 text-muted-foreground text-destructive" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold text-destructive">{formatCurrency(totalDue)}</div>
                    <p className="text-xs text-muted-foreground">Outstanding amount {getRangeTitle()}</p>
                </CardContent>
            </Card>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
            <CardTitle>All-Time Payment History</CardTitle>
            <CardDescription>A complete log of all payments you have received from the clinic.</CardDescription>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Sr. No.</TableHead>
                        <TableHead>Date & Time</TableHead>
                        <TableHead>Year</TableHead>
                        <TableHead className="text-right">Amount Paid</TableHead>
                        <TableHead className="text-right">Remaining Due</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {paymentHistory.length > 0 ? paymentHistory.map((p, index) => (
                        <TableRow key={p.id}>
                            <TableCell>{index + 1}</TableCell>
                            <TableCell>{format(parseISO(p.date), 'dd-MM-yyyy HH:mm')}</TableCell>
                            <TableCell>{p.year}</TableCell>
                            <TableCell className="text-right font-medium text-green-600">{formatCurrency(p.amountPaid)}</TableCell>
                            <TableCell className="text-right font-semibold text-destructive">{formatCurrency(p.remainingDue)}</TableCell>
                        </TableRow>
                    )) : (
                        <TableRow>
                            <TableCell colSpan={5} className="text-center">No payment history found.</TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </CardContent>
      </Card>
    </div>
  );
}
