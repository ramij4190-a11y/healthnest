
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
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor, FenoBill, AllergyBill } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, parseISO, isValid, subDays, eachDayOfInterval, isWithinInterval, startOfDay, endOfDay } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Printer, IndianRupee, Users, TrendingUp, Wallet, Stethoscope } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

interface PerformanceData {
  paidAppointments: number;
  unpaidAppointments: number;
  totalRevenue: number;
  totalDoctorEarnings: number;
  totalClinicEarnings: number;
}

interface DoctorPerformance {
    doctor: Doctor;
    paidAppointments: number;
    unpaidAppointments: number;
    totalRevenue: number;
    clinicEarnings: number;
    doctorEarnings: number;
}

interface PaymentMethodSummary {
    Cash: number;
    UPI: number;
    Card: number;
    Free: number;
}

interface DailySummary {
    date: string;
    totalPatients: number;
    paidPatients: number;
    unpaidPatients: number;
    doctorPayment: number;
    clinicEarning: number;
    cash: number;
    upi: number;
    card: number;
    total: number;
}

export default function ClinicPerformancePage() {
  const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);
  const [allFenoBills, setAllFenoBills] = useState<FenoBill[]>([]);
  const [allAllergyBills, setAllAllergyBills] = useState<AllergyBill[]>([]);
  const [allDoctors, setAllDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [performanceData, setPerformanceData] = useState<PerformanceData>({
    paidAppointments: 0,
    unpaidAppointments: 0,
    totalRevenue: 0,
    totalDoctorEarnings: 0,
    totalClinicEarnings: 0,
  });
  const [doctorPerformance, setDoctorPerformance] = useState<DoctorPerformance[]>([]);
  const [dailySummaries, setDailySummaries] = useState<DailySummary[]>([]);
  const [paymentMethodSummary, setPaymentMethodSummary] = useState<PaymentMethodSummary>({
    Cash: 0,
    UPI: 0,
    Card: 0,
    Free: 0,
  });


  const { toast } = useToast();
  const [startDate, setStartDate] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  useEffect(() => {
    setLoading(true);

    const unsubAppointments = onSnapshot(query(collection(db, 'appointment')), (snapshot) => {
      setAllAppointments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment)));
    });

    const unsubFeno = onSnapshot(query(collection(db, 'feno_bills')), (snapshot) => {
      setAllFenoBills(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FenoBill)));
    });

    const unsubAllergy = onSnapshot(query(collection(db, 'allergy_bills')), (snapshot) => {
      setAllAllergyBills(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AllergyBill)));
    });

    const unsubDoctors = onSnapshot(query(collection(db, 'doctor')), (snapshot) => {
      setAllDoctors(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor)));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching doctors:", error);
      toast({ title: 'Error', description: 'Could not fetch doctors.', variant: 'destructive' });
      setLoading(false);
    });

    return () => {
      unsubAppointments();
      unsubFeno();
      unsubAllergy();
      unsubDoctors();
    };
  }, [toast]);

  useEffect(() => {
    if (loading || allDoctors.length === 0 || !startDate || !endDate) return;

    const start = startOfDay(parseISO(startDate));
    const end = endOfDay(parseISO(endDate));

    if (!isValid(start) || !isValid(end)) return;

    const filteredAppointments = allAppointments.filter(a => {
      const appointmentDate = parseISO(a.appointmentDate);
      return isValid(appointmentDate) && appointmentDate >= start && appointmentDate <= end;
    });

    const filteredFeno = allFenoBills.filter(b => {
        if (!b.billDate) return false;
        const d = b.billDate.toDate();
        return d >= start && d <= end;
    });

    const filteredAllergy = allAllergyBills.filter(b => {
        if (!b.billDate) return false;
        const d = b.billDate.toDate();
        return d >= start && d <= end;
    });
    
    // 1. Calculate Doctor Breakdown
    const docPerformance: DoctorPerformance[] = allDoctors.map(doctor => {
        const doctorAppointments = filteredAppointments.filter(app => app.doctorId === doctor.id);
        const doctorPaid = doctorAppointments.filter(app => app.paymentStatus === 'Paid' && app.paymentMethod !== 'Free');
        const doctorUnpaid = doctorAppointments.filter(app => app.paymentStatus !== 'Paid' && app.paymentMethod !== 'Free');
        
        const docRevenue = doctorPaid.reduce((acc, app) => acc + (app.amountPaid || 0), 0);
        const docClinicShare = doctorPaid.reduce((acc, app) => acc + (doctor.clinicShare || 0), 0);
        
        const docEarnings = doctorPaid.reduce((acc, app) => {
            const hasManualFee = app.manualFee !== null && app.manualFee !== undefined;
            return acc + (hasManualFee ? (app.manualFee! - (doctor.clinicShare || 0)) : (doctor.fees || 0));
        }, 0);

        return {
            doctor,
            paidAppointments: doctorPaid.length,
            unpaidAppointments: doctorUnpaid.length,
            totalRevenue: docRevenue,
            clinicEarnings: docClinicShare,
            doctorEarnings: docEarnings,
        };
    });
    setDoctorPerformance(docPerformance);

    // 2. Calculate Daily Summary
    const interval = eachDayOfInterval({ start, end });
    const dailyData: DailySummary[] = interval.map(day => {
        const dateStr = format(day, 'yyyy-MM-dd');
        const dayStart = startOfDay(day);
        const dayEnd = endOfDay(day);

        const dayApps = filteredAppointments.filter(a => a.appointmentDate === dateStr);
        const dayPaidApps = dayApps.filter(a => a.paymentStatus === 'Paid');
        
        const dayFeno = filteredFeno.filter(b => format(b.billDate.toDate(), 'yyyy-MM-dd') === dateStr);
        const dayAllergy = filteredAllergy.filter(b => format(b.billDate.toDate(), 'yyyy-MM-dd') === dateStr);

        let cash = 0, upi = 0, card = 0, total = 0, clinic = 0, docPay = 0;

        dayPaidApps.forEach(a => {
            const doc = allDoctors.find(d => d.id === a.doctorId);
            const amt = a.amountPaid || 0;
            if (a.paymentMethod === 'Cash') cash += amt;
            if (a.paymentMethod === 'UPI') upi += amt;
            if (a.paymentMethod === 'Card') card += amt;
            total += amt;
            
            if (doc) {
                const cShare = a.paymentMethod === 'Free' ? 0 : (doc.clinicShare || 0);
                clinic += cShare;
                docPay += (amt - cShare);
            }
        });

        dayFeno.forEach(b => {
            const amt = b.amount || 0;
            if (b.paymentMode === 'Cash') cash += amt;
            if (b.paymentMode === 'UPI') upi += amt;
            if (b.paymentMode === 'Card') card += amt;
            total += amt;
            clinic += amt;
        });

        dayAllergy.forEach(b => {
            const amt = b.payableAmount || 0;
            if (b.paymentMode === 'Cash') cash += amt;
            if (b.paymentMode === 'UPI') upi += amt;
            if (b.paymentMode === 'Card') card += amt;
            total += amt;
            clinic += amt;
        });

        return {
            date: dateStr,
            totalPatients: dayApps.length,
            paidPatients: dayPaidApps.length,
            unpaidPatients: dayApps.length - dayPaidApps.length,
            doctorPayment: docPay,
            clinicEarning: clinic,
            cash, upi, card, total
        };
    }).filter(d => d.total > 0 || d.totalPatients > 0).sort((a,b) => b.date.localeCompare(a.date));
    
    setDailySummaries(dailyData);

    // 3. Overall Totals
    const overallRevenue = dailyData.reduce((acc, d) => acc + d.total, 0);
    const overallClinic = dailyData.reduce((acc, d) => acc + d.clinicEarning, 0);
    const overallDoc = dailyData.reduce((acc, d) => acc + d.doctorPayment, 0);
    const overallPaid = dailyData.reduce((acc, d) => acc + d.paidPatients, 0);
    const overallUnpaid = dailyData.reduce((acc, d) => acc + d.unpaidPatients, 0);

    setPerformanceData({
        paidAppointments: overallPaid,
        unpaidAppointments: overallUnpaid,
        totalRevenue: overallRevenue,
        totalClinicEarnings: overallClinic,
        totalDoctorEarnings: overallDoc
    });

    const paymentSum: PaymentMethodSummary = {
        Cash: dailyData.reduce((acc, d) => acc + d.cash, 0),
        UPI: dailyData.reduce((acc, d) => acc + d.upi, 0),
        Card: dailyData.reduce((acc, d) => acc + d.card, 0),
        Free: 0
    };
    setPaymentMethodSummary(paymentSum);

  }, [allAppointments, allFenoBills, allAllergyBills, allDoctors, startDate, endDate, loading]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(amount || 0);
  };

  const handlePrintReport = () => {
    const reportWindow = window.open('', '_blank');
    if (!reportWindow) return;

    const content = `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h1 style="text-align: center;">Health Nest Clinic Performance Report</h1>
            <p style="text-align: center;">Range: ${startDate} to ${endDate}</p>
            <hr/>
            <h3>Summary</h3>
            <table style="width: 100%; border-collapse: collapse;">
                <tr><td>Total Revenue:</td><td>${formatCurrency(performanceData.totalRevenue)}</td></tr>
                <tr><td>Clinic Earnings:</td><td>${formatCurrency(performanceData.totalClinicEarnings)}</td></tr>
                <tr><td>Doctor Earnings:</td><td>${formatCurrency(performanceData.totalDoctorEarnings)}</td></tr>
            </table>
            <br/>
            <h3>Daily Summary</h3>
            <table style="width: 100%; border-collapse: collapse; font-size: 12px;" border="1">
                <thead>
                    <tr><th>Date</th><th>Patients</th><th>Cash</th><th>UPI</th><th>Total</th></tr>
                </thead>
                <tbody>
                    ${dailySummaries.map(d => `
                        <tr>
                            <td>${d.date}</td>
                            <td>${d.totalPatients}</td>
                            <td>${d.cash}</td>
                            <td>${d.upi}</td>
                            <td>${d.total}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;

    reportWindow.document.write(content);
    reportWindow.document.close();
    reportWindow.print();
  };


  return (
    <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">Clinic Performance</h1>
                <p className="text-muted-foreground">Detailed revenue and activity breakdown for all services.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-[160px]"
                />
                <span className="text-muted-foreground">to</span>
                 <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-[160px]"
                />
                <Button onClick={handlePrintReport} disabled={loading} variant="outline">
                    <Printer className="mr-2 h-4 w-4" />
                    Print Report
                </Button>
            </div>
        </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(performanceData.totalRevenue)}</div>
            <p className="text-xs text-muted-foreground">All appointments & tests</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Clinic Net</CardTitle>
            <Wallet className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{formatCurrency(performanceData.totalClinicEarnings)}</div>
            <p className="text-xs text-muted-foreground">Clinic's actual earning</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Doctor Net</CardTitle>
            <Stethoscope className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(performanceData.totalDoctorEarnings)}</div>
            <p className="text-xs text-muted-foreground">Total payout to doctors</p>
          </CardContent>
        </Card>
         <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Patients</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{performanceData.paidAppointments}</div>
            <p className="text-xs text-muted-foreground">{performanceData.unpaidAppointments} unpaid/pending</p>
          </CardContent>
        </Card>
      </div>

    <Card>
        <CardHeader>
            <CardTitle>Doctor Performance Breakdown</CardTitle>
            <CardDescription>Individual earnings and patient load per doctor.</CardDescription>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Doctor</TableHead>
                        <TableHead className="text-center">Paid Appt.</TableHead>
                        <TableHead className="text-center">Unpaid Appt.</TableHead>
                        <TableHead className="text-right">Gross Fees</TableHead>
                        <TableHead className="text-right">Clinic Share</TableHead>
                        <TableHead className="text-right">Doctor Net</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {loading ? (
                        <TableRow><TableCell colSpan={6}><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                    ) : doctorPerformance.map(dp => (
                        <TableRow key={dp.doctor.id}>
                            <TableCell>
                                <div className="flex items-center gap-2">
                                    <Avatar className="h-8 w-8">
                                        <AvatarImage src={dp.doctor.profile_image_url} />
                                        <AvatarFallback>{dp.doctor.name[0]}</AvatarFallback>
                                    </Avatar>
                                    <span className="font-medium">{dp.doctor.name}</span>
                                </div>
                            </TableCell>
                            <TableCell className="text-center font-bold">{dp.paidAppointments}</TableCell>
                            <TableCell className="text-center text-muted-foreground">{dp.unpaidAppointments}</TableCell>
                            <TableCell className="text-right">{formatCurrency(dp.totalRevenue)}</TableCell>
                            <TableCell className="text-right text-green-600 font-medium">{formatCurrency(dp.clinicEarnings)}</TableCell>
                            <TableCell className="text-right font-bold">{formatCurrency(dp.doctorEarnings)}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </CardContent>
    </Card>

    <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-1">
            <CardHeader>
                <CardTitle>Payment Mode Totals</CardTitle>
                <CardDescription>Collection breakdown across methods.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex justify-between items-center p-3 border rounded-lg bg-green-50/50">
                    <span className="font-medium">Cash</span>
                    <span className="text-xl font-bold">{formatCurrency(paymentMethodSummary.Cash)}</span>
                </div>
                <div className="flex justify-between items-center p-3 border rounded-lg bg-blue-50/50">
                    <span className="font-medium">UPI</span>
                    <span className="text-xl font-bold">{formatCurrency(paymentMethodSummary.UPI)}</span>
                </div>
                <div className="flex justify-between items-center p-3 border rounded-lg bg-purple-50/50">
                    <span className="font-medium">Card</span>
                    <span className="text-xl font-bold">{formatCurrency(paymentMethodSummary.Card)}</span>
                </div>
            </CardContent>
        </Card>

        <Card className="md:col-span-2">
            <CardHeader>
                <CardTitle>Daily Summary Log</CardTitle>
                <CardDescription>Financial summary for each day in the selected range.</CardDescription>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead className="text-center">Pts.</TableHead>
                            <TableHead className="text-right">Cash</TableHead>
                            <TableHead className="text-right">UPI</TableHead>
                            <TableHead className="text-right">Total Collection</TableHead>
                            <TableHead className="text-right">Clinic Net</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading ? (
                             <TableRow><TableCell colSpan={6}><Skeleton className="h-20 w-full" /></TableCell></TableRow>
                        ) : dailySummaries.map(d => (
                            <TableRow key={d.date}>
                                <TableCell className="font-medium">{format(parseISO(d.date), 'dd MMM yy')}</TableCell>
                                <TableCell className="text-center">
                                    <Badge variant="outline">{d.totalPatients}</Badge>
                                </TableCell>
                                <TableCell className="text-right text-xs">{formatCurrency(d.cash)}</TableCell>
                                <TableCell className="text-right text-xs">{formatCurrency(d.upi)}</TableCell>
                                <TableCell className="text-right font-bold">{formatCurrency(d.total)}</TableCell>
                                <TableCell className="text-right text-green-600 font-bold">{formatCurrency(d.clinicEarning)}</TableCell>
                            </TableRow>
                        ))}
                        {dailySummaries.length === 0 && !loading && (
                            <TableRow><TableCell colSpan={6} className="text-center h-24">No financial activity found for this range.</TableCell></TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    </div>
    </div>
  );
}
