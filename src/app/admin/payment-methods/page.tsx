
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
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, FenoBill, AllergyBill, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, parseISO, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isValid, isWithinInterval } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { IndianRupee, ChevronLeft, ChevronRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

type TimeRangePreset = 'today' | 'week' | 'month' | 'custom';

export default function PaymentMethodsPage() {
  const [paidAppointments, setPaidAppointments] = useState<Appointment[]>([]);
  const [fenoBills, setFenoBills] = useState<FenoBill[]>([]);
  const [allergyBills, setAllergyBills] = useState<AllergyBill[]>([]);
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

    const unsubDoctors = onSnapshot(query(collection(db, 'doctor')), (snapshot) => {
        setDoctors(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor)));
    });

    const unsubAppointments = onSnapshot(query(collection(db, 'appointment')), (snapshot) => {
        setPaidAppointments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment)).filter(a => a.paymentStatus === 'Paid'));
    });

    const unsubFeno = onSnapshot(query(collection(db, 'feno_bills')), (snapshot) => {
        setFenoBills(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FenoBill)));
    });

    const unsubAllergy = onSnapshot(query(collection(db, 'allergy_bills')), (snapshot) => {
        setAllergyBills(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AllergyBill)));
        setLoading(false);
    }, (error) => {
        toast({ title: "Error", description: "Could not fetch payment data.", variant: "destructive" });
        setLoading(false);
    });

    return () => {
      unsubDoctors();
      unsubAppointments();
      unsubFeno();
      unsubAllergy();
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
    }
    setDateRange({ start, end });
    setCurrentPage(1);
  }, [timeRangePreset, customStartDate, customEndDate]);
  
  const getCombinedTransactions = () => {
    if (!dateRange) return [];
    
    const transactions: any[] = [];

    paidAppointments.forEach(a => {
        const d = parseISO(a.appointmentDate);
        if (isValid(d) && isWithinInterval(d, { start: dateRange.start, end: dateRange.end })) {
            const doctor = doctors.find(doc => doc.id === a.doctorId);
            transactions.push({
                id: a.id,
                name: a.patientName,
                type: 'Appointment',
                doctorName: doctor ? doctor.name : 'N/A',
                date: a.appointmentDate,
                method: a.paymentMethod,
                amount: a.amountPaid || 0,
                sortDate: d
            });
        }
    });

    fenoBills.forEach(b => {
        if (!b.billDate) return;
        const d = b.billDate?.toDate?.() || new Date(0);
        if (isWithinInterval(d, { start: dateRange.start, end: dateRange.end })) {
             transactions.push({
                id: b.id,
                name: b.patientName,
                type: b.serviceType ? `${b.serviceType} Bill` : 'FeNO Bill',
                doctorName: 'Clinic',
                date: format(d, 'yyyy-MM-dd'),
                method: b.paymentMode,
                amount: b.amount || 0,
                sortDate: d
            });
        }
    });

    allergyBills.forEach(b => {
        if (!b.billDate) return;
        const d = b.billDate?.toDate?.() || new Date(0);
        if (isWithinInterval(d, { start: dateRange.start, end: dateRange.end })) {
             transactions.push({
                id: b.id,
                name: b.patientName,
                type: 'Allergy Bill',
                doctorName: b.referralDoctor || 'Clinic',
                date: format(d, 'yyyy-MM-dd'),
                method: b.paymentMode,
                amount: b.payableAmount || 0,
                sortDate: d
            });
        }
    });

    return transactions.sort((a, b) => b.sortDate.getTime() - a.sortDate.getTime());
  }
  
  const allTransactions = getCombinedTransactions();
  const paginatedTransactions = allTransactions.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const totalPages = Math.ceil(allTransactions.length / itemsPerPage);

  const paymentTotals = allTransactions.reduce((acc, t) => {
    if (t.method === 'Cash') acc.Cash += t.amount;
    else if (t.method === 'UPI') acc.UPI += t.amount;
    else if (t.method === 'Card') acc.Card += t.amount;
    acc.Total += t.amount;
    return acc;
  }, { Cash: 0, UPI: 0, Card: 0, Total: 0 });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount || 0);
  };

  if (loading) return <div className="p-8">Loading Financial Data...</div>;

  return (
    <div className="flex flex-col gap-6">
    <Card>
        <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                    <CardTitle>Unified Transaction Summary</CardTitle>
                    <CardDescription>Includes Appointments, FeNO, ECG, and Allergy Bills.</CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Select value={timeRangePreset} onValueChange={(value) => setTimeRangePreset(value as TimeRangePreset)}>
                        <SelectTrigger className="w-[150px]"><SelectValue placeholder="Select Range" /></SelectTrigger>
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
                                className="w-full sm:w-[150px]"
                            />
                            <span className="text-muted-foreground">to</span>
                            <Input 
                                type="date"
                                value={customEndDate}
                                onChange={(e) => setCustomEndDate(e.target.value)}
                                className="w-full sm:w-[150px]"
                            />
                        </>
                    )}
                </div>
            </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-4">
            <Card><CardHeader><CardTitle className="text-sm">Total Cash</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{formatCurrency(paymentTotals.Cash)}</CardContent></Card>
            <Card><CardHeader><CardTitle className="text-sm">Total UPI</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{formatCurrency(paymentTotals.UPI)}</CardContent></Card>
            <Card><CardHeader><CardTitle className="text-sm">Total Card</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{formatCurrency(paymentTotals.Card)}</CardContent></Card>
            <Card className="bg-primary/5"><CardHeader><CardTitle className="text-sm">Total Collections</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{formatCurrency(paymentTotals.Total)}</CardContent></Card>
        </CardContent>
    </Card>

    <Card>
      <CardHeader><CardTitle>Transaction Log</CardTitle></CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Patient</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Doctor</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Method</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedTransactions.map((t, index) => (
                <TableRow key={`${t.type}-${t.id}`}>
                    <TableCell className="font-medium">{t.name}</TableCell>
                    <TableCell><Badge variant="outline">{t.type}</Badge></TableCell>
                    <TableCell>{t.doctorName}</TableCell>
                    <TableCell>{t.date}</TableCell>
                    <TableCell>{t.method}</TableCell>
                    <TableCell className="text-right font-bold text-green-600">{formatCurrency(t.amount)}</TableCell>
                </TableRow>
            ))}
            {paginatedTransactions.length === 0 && (
                <TableRow>
                    <TableCell colSpan={6} className="text-center h-24">No transactions found for the selected range.</TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>
        <div className="flex items-center justify-between py-4">
            <div className="text-sm text-muted-foreground">Page {currentPage} of {totalPages || 1}</div>
            <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}><ChevronLeft className="h-4 w-4" /></Button>
                <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages || totalPages === 0}><ChevronRight className="h-4 w-4" /></Button>
            </div>
        </div>
      </CardContent>
    </Card>
    </div>
  );
}
