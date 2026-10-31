
'use client';

import { useEffect, useState, Fragment } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { collection, onSnapshot, query, writeBatch, addDoc, serverTimestamp, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Doctor, Appointment, DoctorPayment, DoctorPaymentSummary } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, parseISO, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, isValid } from 'date-fns';
import { ChevronsUpDown, History, Receipt, DollarSign, Wallet, LineChart, ShieldCheck } from 'lucide-react';
import { PaymentUpdateDialog } from './_components/payment-update-dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';


type TimeRangePreset = 'today' | 'week' | 'month' | 'year' | 'custom';


export default function PaymentsPage() {
  const [allDoctors, setAllDoctors] = useState<Doctor[]>([]);
  const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);
  const [allPayments, setAllPayments] = useState<DoctorPayment[]>([]);
  const [paymentSummaries, setPaymentSummaries] = useState<DoctorPaymentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSettleLoading, setIsSettleLoading] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedDoctorSummary, setSelectedDoctorSummary] = useState<DoctorPaymentSummary | null>(null);
  const { toast } = useToast();
  
  const [timeRangePreset, setTimeRangePreset] = useState<TimeRangePreset>('today');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [dateRange, setDateRange] = useState<{ start: Date; end: Date } | null>(null);
  const [paymentDateForDialog, setPaymentDateForDialog] = useState<string>(format(new Date(), 'yyyy-MM-dd'));

  const [expandedDoctorId, setExpandedDoctorId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);

    const qDoctors = query(collection(db, 'doctor'));
    const qAppointments = query(collection(db, 'appointment'));
    const qPayments = query(collection(db, 'doctor_payments'));

    const unsubDoctors = onSnapshot(qDoctors, (snapshot) => setAllDoctors(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor))));
    const unsubAppointments = onSnapshot(qAppointments, (snapshot) => setAllAppointments(snapshot.docs.map(doc => ({id: doc.id, ...doc.data() } as Appointment))));
    const unsubPayments = onSnapshot(qPayments, (snapshot) => {
        setAllPayments(snapshot.docs.map(doc => ({id: doc.id, ...doc.data() } as DoctorPayment)));
        setLoading(false);
    }, (error) => {
        console.error("Error fetching payments:", error);
        toast({ title: "Error", description: "Could not fetch payment data.", variant: "destructive" });
        setLoading(false);
    });

    return () => {
      unsubDoctors();
      unsubAppointments();
      unsubPayments();
    };
  }, [toast]);
  
  useEffect(() => {
    const now = new Date();
    let start, end;

    switch (timeRangePreset) {
      case 'today':
        start = startOfDay(now);
        end = endOfDay(now);
        setPaymentDateForDialog(format(now, 'yyyy-MM-dd'));
        break;
      case 'week':
        start = startOfWeek(now);
        end = endOfWeek(now);
        setPaymentDateForDialog(format(now, 'yyyy-MM-dd'));
        break;
      case 'month':
        start = startOfMonth(now);
        end = endOfMonth(now);
        setPaymentDateForDialog(format(now, 'yyyy-MM-dd'));
        break;
      case 'year':
        start = startOfYear(now);
        end = endOfYear(now);
        setPaymentDateForDialog(format(now, 'yyyy-MM-dd'));
        break;
      case 'custom':
        const parsedStart = customStartDate ? startOfDay(parseISO(customStartDate)) : null;
        const parsedEnd = customEndDate ? endOfDay(parseISO(customEndDate)) : null;
        if (parsedStart && parsedEnd && isValid(parsedStart) && isValid(parsedEnd)) {
            start = parsedStart;
            end = parsedEnd;
            setPaymentDateForDialog(customStartDate);
        } else {
            setDateRange(null);
            return;
        }
        break;
      default:
        start = startOfDay(now);
        end = endOfDay(now);
    }
    setDateRange({ start, end });
  }, [timeRangePreset, customStartDate, customEndDate]);


  useEffect(() => {
    if (loading || !dateRange) return;

    const filteredAppointments = allAppointments.filter(a => {
        const appointmentDate = parseISO(a.appointmentDate);
        return a.status === 'Completed' && a.paymentStatus === 'Paid' && a.paymentMethod !== 'Free' && isValid(appointmentDate) &&
               appointmentDate >= dateRange.start && appointmentDate <= dateRange.end;
    });
    
    const filteredPayments = allPayments.filter(p => {
        const paymentDate = parseISO(p.date);
        return isValid(paymentDate) && paymentDate >= dateRange.start && paymentDate <= dateRange.end;
    });

    const summaries = allDoctors.map(doctor => {
        const doctorAppointments = filteredAppointments.filter(a => a.doctorId === doctor.id);
        const totalAppointments = doctorAppointments.length;
        
        const totalFees = doctorAppointments.reduce((acc, app) => acc + (app.amountPaid || 0), 0);
        
        const totalNetEarnings = doctorAppointments.reduce((acc, app) => {
            const hasManualFee = app.manualFee !== null && app.manualFee !== undefined;
            const doctorEarning = hasManualFee 
                ? app.manualFee - (doctor.clinicShare || 0)
                : (doctor.fees || 0);
            return acc + doctorEarning;
        }, 0);
        
        const totalClinicShare = doctorAppointments.reduce((acc, app) => {
            if(app.paymentMethod === 'Free') return acc;
            return acc + (doctor.clinicShare || 0);
        }, 0);

        const doctorPayments = filteredPayments.filter(p => p.doctorId === doctor.id);
        const totalPaid = doctorPayments.reduce((acc, p) => acc + p.amountPaid, 0);
        const totalDue = totalNetEarnings - totalPaid;
        
        const sortedPayments = allPayments
            .filter(p => p.doctorId === doctor.id)
            .sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
            
        const lastPaymentDate = sortedPayments.length > 0 ? sortedPayments[0].date : null;

        return {
            doctor,
            totalAppointments,
            totalFees,
            totalClinicShare,
            totalNetEarnings,
            totalPaid,
            totalDue,
            lastPaymentDate,
            paymentHistory: sortedPayments,
        };
    });

    setPaymentSummaries(summaries);

  }, [allDoctors, allAppointments, allPayments, dateRange, loading]);
  
  const handleUpdateClick = (summary: DoctorPaymentSummary) => {
    const allTimeAppointments = allAppointments.filter(a => a.status === 'Completed' && a.doctorId === summary.doctor.id && a.paymentStatus === 'Paid' && a.paymentMethod !== 'Free');
    
    const allTimeTotalNetEarnings = allTimeAppointments.reduce((acc, app) => {
        const hasManualFee = app.manualFee !== null && app.manualFee !== undefined;
        const doctorEarning = hasManualFee
            ? app.manualFee - (summary.doctor.clinicShare || 0)
            : (summary.doctor.fees || 0);
        return acc + doctorEarning;
    }, 0);
    
    const allTimePayments = allPayments.filter(p => p.doctorId === summary.doctor.id);
    const allTimeTotalPaid = allTimePayments.reduce((acc, p) => acc + p.amountPaid, 0);

    const allTimeSummary = {
        ...summary,
        totalNetEarnings: allTimeTotalNetEarnings,
        totalPaid: allTimeTotalPaid,
        totalDue: allTimeTotalNetEarnings - allTimeTotalPaid,
    }

    setSelectedDoctorSummary(allTimeSummary);
    setIsFormOpen(true);
  }

  const handleSettleAllDues = async () => {
    setIsSettleLoading(true);
    const batch = writeBatch(db);
    const paymentTimestamp = new Date();
    let paymentsMade = 0;

    for (const doctor of allDoctors) {
        const allTimeAppointments = allAppointments.filter(a => a.status === 'Completed' && a.doctorId === doctor.id && a.paymentStatus === 'Paid' && a.paymentMethod !== 'Free');
        
        const allTimeTotalNetEarnings = allTimeAppointments.reduce((acc, app) => {
            const hasManualFee = app.manualFee !== null && app.manualFee !== undefined;
            const doctorEarning = hasManualFee
                ? app.manualFee - (doctor.clinicShare || 0)
                : (doctor.fees || 0);
            return acc + doctorEarning;
        }, 0);
        
        const allTimePayments = allPayments.filter(p => p.doctorId === doctor.id);
        const allTimeTotalPaid = allTimePayments.reduce((acc, p) => acc + p.amountPaid, 0);

        const totalDue = allTimeTotalNetEarnings - allTimeTotalPaid;

        if (totalDue > 0) {
            const paymentRecord = {
                doctorId: doctor.id,
                amountPaid: totalDue,
                date: paymentTimestamp.toISOString(),
                year: format(paymentTimestamp, 'yyyy'),
                remainingDue: 0,
            };
            const paymentRef = doc(collection(db, 'doctor_payments'));
            batch.set(paymentRef, paymentRecord);
            paymentsMade++;
        }
    }

    try {
        await batch.commit();
        if (paymentsMade > 0) {
            toast({
                title: 'Success!',
                description: `Settled all outstanding dues for ${paymentsMade} doctor(s).`,
            });
        } else {
             toast({
                title: 'No Dues Found',
                description: 'All doctor accounts are already settled.',
            });
        }
    } catch(e) {
        console.error("Error settling dues:", e);
        toast({
            title: 'Error',
            description: 'Could not settle all dues. Please try again.',
            variant: 'destructive',
        });
    } finally {
        setIsSettleLoading(false);
    }
};


  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount || 0);
  };
    
  const totalGrossRevenue = paymentSummaries.reduce((acc, s) => acc + s.totalFees, 0);
  const totalClinicEarnings = paymentSummaries.reduce((acc, s) => acc + s.totalClinicShare, 0);
  const totalDoctorEarnings = paymentSummaries.reduce((acc, s) => acc + s.totalNetEarnings, 0);
  const totalDoctorDue = paymentSummaries.reduce((acc, s) => acc + s.totalDue, 0);

  const getRangeTitle = () => {
    switch (timeRangePreset) {
      case 'today': return 'for Today';
      case 'week': return 'for This Week';
      case 'month': return 'for This Month';
      case 'year': return 'for This Year';
      case 'custom':
        if (customStartDate && customEndDate) {
            return `from ${format(parseISO(customStartDate), 'PP')} to ${format(parseISO(customEndDate), 'PP')}`;
        }
        return 'for custom range';
      default: return '';
    }
  }


  if (loading) {
    return (
        <div className="flex flex-col gap-6">
            <Card>
                <CardHeader><Skeleton className="h-8 w-1/4" /><Skeleton className="h-4 w-1/2" /></CardHeader>
                <CardContent><div className="space-y-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-20 w-full" /><Skeleton className="h-20 w-full" /></div></CardContent>
            </Card>
        </div>
    );
  }

  return (
    <>
    <div className="flex flex-col gap-6">
    <Card>
        <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                    <CardTitle>Financial Overview</CardTitle>
                    <CardDescription>Track clinic and doctor earnings. The default date for new payments is the start of the selected range.</CardDescription>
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
                            <SelectItem value="year">This Year</SelectItem>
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
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="outline" disabled={isSettleLoading}>
                                <ShieldCheck className="mr-2 h-4 w-4" />
                                {isSettleLoading ? 'Processing...' : 'Settle All Dues'}
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Are you sure you want to settle all dues?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    This will calculate the total outstanding balance for every doctor and create a payment record to clear it. This action cannot be undone.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={handleSettleAllDues}>Yes, Settle All</AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
           <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Gross Revenue</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(totalGrossRevenue)}</div>
                <p className="text-xs text-muted-foreground">Total fees {getRangeTitle()}</p>
              </CardContent>
            </Card>
             <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Clinic Earnings</CardTitle>
                <Wallet className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(totalClinicEarnings)}</div>
                <p className="text-xs text-muted-foreground">Clinic's share {getRangeTitle()}</p>
              </CardContent>
            </Card>
             <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Doctor Earnings</CardTitle>
                 <LineChart className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{formatCurrency(totalDoctorEarnings)}</div>
                <p className="text-xs text-muted-foreground">Net doctor earnings {getRangeTitle()}</p>
              </CardContent>
            </Card>
             <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Due to Doctors</CardTitle>
                 <Receipt className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">{formatCurrency(totalDoctorDue)}</div>
                <p className="text-xs text-muted-foreground">Outstanding payments {getRangeTitle()}</p>
              </CardContent>
            </Card>
        </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>Doctor Payment Breakdown</CardTitle>
        <CardDescription>
            Earnings and payment status for each doctor {getRangeTitle()}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sr. No.</TableHead>
              <TableHead>Doctor</TableHead>
              <TableHead className="text-right">Net Earnings</TableHead>
              <TableHead className="text-right">Paid Amount</TableHead>
              <TableHead className="text-right">Due Amount</TableHead>
              <TableHead>Last Payment Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paymentSummaries.map((summary, index) => {
              const isExpanded = expandedDoctorId === summary.doctor.id;
              return (
                <Fragment key={summary.doctor.id}>
                  <TableRow>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell className="font-medium">{summary.doctor.name}</TableCell>
                    <TableCell className="text-right">{formatCurrency(summary.totalNetEarnings)}</TableCell>
                    <TableCell className="text-right text-green-600">{formatCurrency(summary.totalPaid)}</TableCell>
                    <TableCell className="text-right font-semibold text-destructive">{formatCurrency(summary.totalDue)}</TableCell>
                    <TableCell>
                        {summary.lastPaymentDate ? format(parseISO(summary.lastPaymentDate), 'PP') : 'N/A'}
                    </TableCell>
                    <TableCell className="text-right flex items-center justify-end gap-2">
                        <Button size="sm" onClick={() => handleUpdateClick(summary)}>
                            <Receipt className="mr-2 h-4 w-4" />
                            Record Payment
                        </Button>
                        {summary.paymentHistory.length > 0 && (
                            <Button 
                                variant="outline" 
                                size="icon" 
                                className="h-9 w-9"
                                onClick={() => setExpandedDoctorId(isExpanded ? null : summary.doctor.id)}
                            >
                                <ChevronsUpDown className="h-4 w-4" />
                                <span className="sr-only">Toggle History</span>
                            </Button>
                        )}
                    </TableCell>
                  </TableRow>
                  {isExpanded && summary.paymentHistory.length > 0 && (
                        <TableRow>
                            <TableCell colSpan={7} className="p-0">
                                <div className="p-4 bg-muted/50">
                                    <div className="flex items-center gap-2 mb-2">
                                      <History className="h-5 w-5" />
                                      <h4 className="font-semibold">Full Payment History for {summary.doctor.name}</h4>
                                    </div>
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Sr. No.</TableHead>
                                                <TableHead>Date</TableHead>
                                                <TableHead className="text-right">Amount Paid</TableHead>
                                                <TableHead className="text-right">Remaining Due After Txn</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {summary.paymentHistory.map((p, pIndex) => (
                                                <TableRow key={p.id}>
                                                    <TableCell>{pIndex + 1}</TableCell>
                                                    <TableCell>{format(parseISO(p.date), 'Pp')}</TableCell>
                                                    <TableCell className="text-right">{formatCurrency(p.amountPaid)}</TableCell>
                                                    <TableCell className="text-right font-medium text-destructive">{formatCurrency(p.remainingDue)}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </TableCell>
                        </TableRow>
                  )}
                </Fragment>
              )
            })}
            {paymentSummaries.length === 0 && (
                <TableRow>
                    <TableCell colSpan={7} className="text-center h-24">No doctor data or payments for the selected period.</TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
    </div>
    <PaymentUpdateDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        summary={selectedDoctorSummary}
        paymentDate={paymentDateForDialog}
        onFormSubmit={() => setIsFormOpen(false)}
    />
    </>
  );
}
