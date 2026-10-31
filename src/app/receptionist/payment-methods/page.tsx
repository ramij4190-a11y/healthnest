'use client';

import { useEffect, useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, parseISO, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isValid, isWithinInterval } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { IndianRupee, ChevronLeft, ChevronRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

type TimeRangePreset = 'today' | 'week' | 'month' | 'custom';

export default function ReceptionistPaymentMethodsPage() {
  const [paidAppointments, setPaidAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  
  const [timeRangePreset, setTimeRangePreset] = useState<TimeRangePreset>('today');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [dateRange, setDateRange] = useState<{ start: Date; end: Date } | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  useEffect(() => {
    setLoading(true);

    const qDoctors = query(collection(db, 'doctor'));
    const qAppointments = query(collection(db, 'appointment'), where('paymentStatus', '==', 'Paid'));

    const unsubDoctors = onSnapshot(qDoctors, (snapshot) => {
        setDoctors(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor)));
    });

    const unsubAppointments = onSnapshot(qAppointments, (snapshot) => {
        const appointmentsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment))
            .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
        setPaidAppointments(appointmentsData);
        setLoading(false);
    }, (error) => {
        console.error("Error fetching payments:", error);
        toast({ title: "Error", description: "Could not fetch payment data.", variant: "destructive" });
        setLoading(false);
    });

    return () => {
      unsubDoctors();
      unsubAppointments();
    };
  }, [toast]);
  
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
      case 'month':
        start = startOfMonth(now);
        end = endOfMonth(now);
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
      default:
        start = startOfDay(now);
        end = endOfDay(now);
        break;
    }
    setDateRange({ start, end });
    setCurrentPage(1);
  }, [timeRangePreset, customStartDate, customEndDate]);
  
  const getFilteredAppointments = () => {
    if (!dateRange) return [];
    return paidAppointments.filter(a => {
        const appointmentDate = parseISO(a.appointmentDate);
        return isValid(appointmentDate) && isWithinInterval(appointmentDate, { start: dateRange.start, end: dateRange.end });
    });
  }
  
  const filteredAppointments = getFilteredAppointments();
  const totalPages = Math.ceil(filteredAppointments.length / itemsPerPage);
  const paginatedAppointments = filteredAppointments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const getPaymentTotals = () => {
    const totals = {
      Cash: 0,
      UPI: 0,
      Card: 0,
      Total: 0,
    };

    filteredAppointments.forEach(app => {
      const amount = app.amountPaid || 0;
      if (app.paymentMethod && totals[app.paymentMethod as keyof typeof totals] !== undefined) {
        totals[app.paymentMethod as keyof typeof totals] += amount;
      }
      totals.Total += amount;
    });

    return totals;
  };

  const paymentTotals = getPaymentTotals();

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount || 0);
  };

  const getRangeTitle = () => {
    switch (timeRangePreset) {
      case 'today': return 'Today\'s';
      case 'week': return 'This Week\'s';
      case 'month': return 'This Month\'s';
      case 'custom': return 'Custom Range';
      default: return 'Total';
    }
  }

  if (loading) {
    return (
        <Card>
            <CardHeader><Skeleton className="h-8 w-1/4" /><Skeleton className="h-4 w-1/2" /></CardHeader>
            <CardContent><div className="space-y-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-20 w-full" /><Skeleton className="h-20 w-full" /></div></CardContent>
        </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
    <Card>
        <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                    <CardTitle>Payment Method Summary</CardTitle>
                    <CardDescription>Review all successful transactions and their payment methods.</CardDescription>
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
                            <SelectItem value="custom">Custom Range</SelectItem>
                        </SelectContent>
                    </Select>
                    {timeRangePreset === 'custom' && (
                        <div className="flex items-center gap-2">
                            <Input 
                                type="date"
                                value={customStartDate}
                                onChange={(e) => setCustomStartDate(e.target.value)}
                                className="w-full sm:w-[150px]"
                            />
                            <span className="text-muted-foreground">to</span>
                            <Input 
                                type="date"
                                value={customEndDate}
                                onChange={(e) => setCustomEndDate(e.target.value)}
                                className="w-full sm:w-[150px]"
                            />
                        </div>
                    )}
                </div>
            </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Cash</CardTitle>
                <IndianRupee className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(paymentTotals.Cash)}</div>
                <p className="text-xs text-muted-foreground">{getRangeTitle()} cash payments</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total UPI</CardTitle>
                <IndianRupee className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(paymentTotals.UPI)}</div>
                <p className="text-xs text-muted-foreground">{getRangeTitle()} UPI payments</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Card</CardTitle>
                <IndianRupee className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(paymentTotals.Card)}</div>
                <p className="text-xs text-muted-foreground">{getRangeTitle()} card payments</p>
              </CardContent>
            </Card>
             <Card className="bg-primary/5">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Received</CardTitle>
                <IndianRupee className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(paymentTotals.Total)}</div>
                <p className="text-xs text-muted-foreground">{getRangeTitle()} total collections</p>
              </CardContent>
            </Card>
        </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>Transaction Log</CardTitle>
        <CardDescription>
            A detailed list of all payments received {getRangeTitle().toLocaleLowerCase()}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sr. No.</TableHead>
              <TableHead>Patient</TableHead>
              <TableHead>Doctor</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Details</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedAppointments.map((appointment, index) => {
              const doctor = doctors.find(d => d.id === appointment.doctorId);
              const displayIndex = ((currentPage - 1) * itemsPerPage) + index + 1;
              return (
                <TableRow key={appointment.id}>
                    <TableCell>{displayIndex}</TableCell>
                    <TableCell className="font-medium">{appointment.patientName}</TableCell>
                    <TableCell>{doctor?.name || 'N/A'}</TableCell>
                    <TableCell>{appointment.appointmentDate}</TableCell>
                    <TableCell>
                        <Badge variant={
                            appointment.paymentMethod === 'Cash' ? 'secondary' :
                            appointment.paymentMethod === 'UPI' ? 'default' :
                            'outline'
                        }>{appointment.paymentMethod}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{appointment.paymentDetails || '-'}</TableCell>
                    <TableCell className="text-right font-semibold text-green-600">{formatCurrency(appointment.amountPaid || 0)}</TableCell>
                </TableRow>
              )
            })}
            {paginatedAppointments.length === 0 && (
                <TableRow>
                    <TableCell colSpan={7} className="text-center h-24">No payments recorded for the selected period.</TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>

        {/* Pagination UI */}
        <div className="flex items-center justify-between space-x-2 py-4">
            <div className="text-sm text-muted-foreground">
                Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredAppointments.length)} of {filteredAppointments.length} entries
            </div>
            <div className="flex items-center space-x-2">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                >
                    <ChevronLeft className="h-4 w-4 mr-1" /> Previous
                </Button>
                <div className="text-sm font-medium">Page {currentPage} of {totalPages || 1}</div>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages || totalPages === 0}
                >
                    Next <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
            </div>
        </div>
      </CardContent>
    </Card>
    </div>
  );
}
