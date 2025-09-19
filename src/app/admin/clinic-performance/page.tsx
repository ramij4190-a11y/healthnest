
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
import type { Appointment, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, parseISO, startOfMonth, endOfMonth, isValid, subDays } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Printer } from 'lucide-react';

interface PerformanceData {
  paidAppointments: number;
  unpaidAppointments: number;
  totalRevenue: number;
  totalDoctorEarnings: number;
  totalClinicEarnings: number;
}

export default function ClinicPerformancePage() {
  const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);
  const [allDoctors, setAllDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [performanceData, setPerformanceData] = useState<PerformanceData>({
    paidAppointments: 0,
    unpaidAppointments: 0,
    totalRevenue: 0,
    totalDoctorEarnings: 0,
    totalClinicEarnings: 0,
  });

  const { toast } = useToast();
  const [startDate, setStartDate] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  useEffect(() => {
    setLoading(true);

    const unsubAppointments = onSnapshot(query(collection(db, 'appointment')), (snapshot) => {
      setAllAppointments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment)));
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
      unsubDoctors();
    };
  }, [toast]);

  useEffect(() => {
    if (loading || allAppointments.length === 0 || allDoctors.length === 0 || !startDate || !endDate) {
        if (!loading) {
            setPerformanceData({
                paidAppointments: 0,
                unpaidAppointments: 0,
                totalRevenue: 0,
                totalDoctorEarnings: 0,
                totalClinicEarnings: 0,
            });
        }
        return;
    }

    const start = startOfMonth(parseISO(startDate));
    const end = endOfMonth(parseISO(endDate));

    const filteredAppointments = allAppointments.filter(a => {
      const appointmentDate = parseISO(a.appointmentDate);
      return isValid(appointmentDate) && appointmentDate >= start && appointmentDate <= end;
    });
    
    let paidCount = 0;
    let unpaidCount = 0;
    let revenue = 0;
    let doctorEarnings = 0;
    let clinicEarnings = 0;

    filteredAppointments.forEach(app => {
      if (app.paymentStatus === 'Paid') {
        paidCount++;
        const doctor = allDoctors.find(d => d.id === app.doctorId);
        if (doctor) {
            const appointmentRevenue = app.amountPaid || ((doctor.fees || 0) + (doctor.clinicShare || 0));
            const clinicShare = doctor.clinicShare || 0;
            const doctorShare = appointmentRevenue - clinicShare;

            revenue += appointmentRevenue;
            doctorEarnings += doctorShare;
            clinicEarnings += clinicShare;
        }
      } else {
        unpaidCount++;
      }
    });

    setPerformanceData({
      paidAppointments: paidCount,
      unpaidAppointments: unpaidCount,
      totalRevenue: revenue,
      totalDoctorEarnings: doctorEarnings,
      totalClinicEarnings: clinicEarnings,
    });

  }, [allAppointments, allDoctors, startDate, endDate, loading]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount || 0);
  };
  
  const getPrintableContent = () => {
    const reportDate = format(new Date(), 'PP');
    return `
      <div style="font-family: Arial, sans-serif; color: black; width: 210mm; min-height: 297mm; margin: auto; padding: 20px; background: white; font-size: 10px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="font-size: 16px; font-weight: bold; margin: 0;">Clinic Performance Report</h1>
          <p style="font-size: 11px; margin: 0;">Health Nest Bardhaman</p>
          <p style="font-size: 11px; margin: 0;">Report for period: ${format(parseISO(startDate), 'PP')} to ${format(parseISO(endDate), 'PP')}</p>
          <p style="font-size: 11px; margin: 0;">Generated on: ${reportDate}</p>
        </div>

        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background-color: #f2f2f2;">
              <th style="padding: 6px; border: 1px solid #999; text-align: left;">Metric</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Value</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="padding: 6px; border: 1px solid #999;">Paid Appointments</td><td style="padding: 6px; border: 1px solid #999; text-align: right;">${performanceData.paidAppointments}</td></tr>
            <tr><td style="padding: 6px; border: 1px solid #999;">Unpaid Appointments</td><td style="padding: 6px; border: 1px solid #999; text-align: right;">${performanceData.unpaidAppointments}</td></tr>
            <tr><td style="padding: 6px; border: 1px solid #999; font-weight: bold;">Total Revenue</td><td style="padding: 6px; border: 1px solid #999; text-align: right; font-weight: bold;">${formatCurrency(performanceData.totalRevenue)}</td></tr>
            <tr><td style="padding: 6px; border: 1px solid #999;">Total Doctor Earnings</td><td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(performanceData.totalDoctorEarnings)}</td></tr>
            <tr><td style="padding: 6px; border: 1px solid #999; font-weight: bold;">Total Clinic Earnings</td><td style="padding: 6px; border: 1px solid #999; text-align: right; font-weight: bold;">${formatCurrency(performanceData.totalClinicEarnings)}</td></tr>
          </tbody>
        </table>
        
        <div style="position: absolute; bottom: 20px; width: calc(100% - 40px); text-align: center; font-size: 9px; color: #777;">
            This is an auto-generated report.
        </div>
      </div>
    `;
  };

  const handlePrint = () => {
    const content = getPrintableContent();
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write('<html><head><title>Clinic Performance Report</title>');
      printWindow.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } @page { size: A4; margin: 0; } }</style>');
      printWindow.document.write('</head><body>');
      printWindow.document.write(content);
      printWindow.document.write('</body></html>');
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 250);
    }
  };


  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
            <div>
                <CardTitle>Clinic Performance</CardTitle>
                <CardDescription>
                    Generate a performance report for a selected date range.
                </CardDescription>
            </div>
            <div className="flex items-center gap-2">
                <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-[180px]"
                />
                <span className="text-muted-foreground">to</span>
                 <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-[180px]"
                />
                 <Button onClick={handlePrint} disabled={loading}>
                    <Printer className="mr-2 h-4 w-4" />
                    Print Report
                </Button>
            </div>
        </div>
      </CardHeader>
      <CardContent>
         <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Sr. No.</TableHead>
                    <TableHead>Paid Appointments</TableHead>
                    <TableHead>Unpaid Appointments</TableHead>
                    <TableHead className="text-right">Total Revenue</TableHead>
                    <TableHead className="text-right">Doctor Earnings</TableHead>
                    <TableHead className="text-right">Clinic Earnings</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableRow>
                        <TableCell colSpan={6} className="h-24 text-center">
                            <Skeleton className="h-6 w-full" />
                        </TableCell>
                    </TableRow>
                ) : (
                    <TableRow>
                        <TableCell>1</TableCell>
                        <TableCell className="font-medium">{performanceData.paidAppointments}</TableCell>
                        <TableCell className="font-medium">{performanceData.unpaidAppointments}</TableCell>
                        <TableCell className="text-right font-semibold">{formatCurrency(performanceData.totalRevenue)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(performanceData.totalDoctorEarnings)}</TableCell>
                        <TableCell className="text-right font-semibold text-green-600">{formatCurrency(performanceData.totalClinicEarnings)}</TableCell>
                    </TableRow>
                )}
            </TableBody>
            </Table>
      </CardContent>
    </Card>
  );
}
