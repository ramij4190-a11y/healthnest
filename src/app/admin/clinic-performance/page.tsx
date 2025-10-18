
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
import type { Appointment, Doctor, PaymentMethod } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, parseISO, startOfMonth, endOfMonth, isValid, subDays, eachDayOfInterval } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Printer, IndianRupee, Eye } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';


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

interface DailyDoctorSummary {
    doctorName: string;
    totalPatients: number;
    paidPatients: number;
    unpaidPatients: number;
    doctorPayment: number;
    clinicEarning: number;
    totalRevenue: number;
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
    doctorBreakdown: { [doctorId: string]: DailyDoctorSummary };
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
  const [doctorPerformance, setDoctorPerformance] = useState<DoctorPerformance[]>([]);
  const [paymentMethodSummary, setPaymentMethodSummary] = useState<PaymentMethodSummary>({
    Cash: 0,
    UPI: 0,
    Card: 0,
    Free: 0,
  });
  const [filteredPaidAppointments, setFilteredPaidAppointments] = useState<Appointment[]>([]);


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
            setDoctorPerformance([]);
            setPaymentMethodSummary({ Cash: 0, UPI: 0, Card: 0, Free: 0 });
            setFilteredPaidAppointments([]);
        }
        return;
    }

    const start = parseISO(startDate);
    const end = parseISO(endDate);

    if (!isValid(start) || !isValid(end)) return;

    const filteredAppointments = allAppointments.filter(a => {
      const appointmentDate = parseISO(a.appointmentDate);
      return isValid(appointmentDate) && appointmentDate >= start && appointmentDate <= end;
    });

    const paidAppointmentsInRange = filteredAppointments
        .filter(a => a.paymentStatus === 'Paid')
        .sort((a,b) => parseISO(a.appointmentDate).getTime() - parseISO(b.appointmentDate).getTime());
    setFilteredPaidAppointments(paidAppointmentsInRange);
    
    let paidCount = 0;
    let unpaidCount = 0;
    let revenue = 0;
    let doctorEarningsTotal = 0;
    let clinicEarningsTotal = 0;
    
    const paymentSummary: PaymentMethodSummary = { Cash: 0, UPI: 0, Card: 0, Free: 0 };
    
    const docPerformance: DoctorPerformance[] = allDoctors.map(doctor => {
        const doctorAppointments = filteredAppointments.filter(app => app.doctorId === doctor.id);
        const doctorPaidAppointments = doctorAppointments.filter(app => app.paymentStatus === 'Paid' && app.paymentMethod !== 'Free');
        const doctorUnpaidAppointments = doctorAppointments.filter(app => app.paymentStatus !== 'Paid' && app.paymentMethod !== 'Free');
        
        const paidAppointmentsCount = doctorPaidAppointments.length;
        const unpaidAppointmentsCount = doctorUnpaidAppointments.length;

        const docRevenue = doctorPaidAppointments.reduce((acc, app) => acc + (app.amountPaid || 0), 0);
        
        const docEarnings = doctorPaidAppointments.reduce((acc, app) => {
            const hasManualFee = app.manualFee !== null && app.manualFee !== undefined;
            const doctorEarning = hasManualFee
                ? app.manualFee - (doctor.clinicShare || 0)
                : (doctor.fees || 0);
            return acc + doctorEarning;
        }, 0);
        
        const docClinicShare = doctorPaidAppointments.reduce((acc, app) => {
            if (app.paymentMethod === 'Free') return acc;
            return acc + (doctor.clinicShare || 0)
        }, 0);

        return {
            doctor,
            paidAppointments: paidAppointmentsCount,
            unpaidAppointments: unpaidAppointmentsCount,
            totalRevenue: docRevenue,
            clinicEarnings: docClinicShare,
            doctorEarnings: docEarnings,
        };
    });


    setDoctorPerformance(docPerformance);

    filteredAppointments.forEach(app => {
      if (app.paymentStatus === 'Paid') {
        paidCount++;
        const doctor = allDoctors.find(d => d.id === app.doctorId);
        const amount = app.amountPaid || 0;

        if (app.paymentMethod && paymentSummary.hasOwnProperty(app.paymentMethod)) {
            paymentSummary[app.paymentMethod] += amount;
        }

        if (doctor) {
            const appointmentRevenue = app.amountPaid || 0;
            const hasManualFee = app.manualFee !== null && app.manualFee !== undefined;
            const doctorShare = hasManualFee
                ? app.manualFee - (doctor.clinicShare || 0)
                : (doctor.fees || 0);

            let clinicShare = 0;
            if (app.paymentMethod !== 'Free') {
                clinicShare = doctor.clinicShare || 0;
            }

            revenue += appointmentRevenue;
            doctorEarningsTotal += doctorShare;
            clinicEarningsTotal += clinicShare;
        }
      } else {
        if(app.paymentMethod !== 'Free') {
            unpaidCount++;
        }
      }
    });

    setPerformanceData({
      paidAppointments: paidCount,
      unpaidAppointments: unpaidCount,
      totalRevenue: revenue,
      totalDoctorEarnings: doctorEarningsTotal,
      totalClinicEarnings: clinicEarningsTotal,
    });
    setPaymentMethodSummary(paymentSummary);

  }, [allAppointments, allDoctors, startDate, endDate, loading]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount || 0);
  };

  const getDailySummaryData = () => {
    const start = parseISO(startDate);
    const end = parseISO(endDate);
    
    const dailyData: { [key: string]: DailySummary } = {};
    if (isValid(start) && isValid(end)) {
        const interval = eachDayOfInterval({ start, end });
        interval.forEach(day => {
            const formattedDate = format(day, 'yyyy-MM-dd');
            dailyData[formattedDate] = {
                date: formattedDate,
                totalPatients: 0,
                paidPatients: 0,
                unpaidPatients: 0,
                doctorPayment: 0,
                clinicEarning: 0,
                cash: 0,
                upi: 0,
                card: 0,
                total: 0,
                doctorBreakdown: {},
            };
        });
    }

    allAppointments.forEach(app => {
        if (dailyData[app.appointmentDate]) {
            const daySummary = dailyData[app.appointmentDate];
            const doctor = allDoctors.find(d => d.id === app.doctorId);
            if (!doctor) return;

            daySummary.totalPatients++;

            if (!daySummary.doctorBreakdown[doctor.id]) {
                daySummary.doctorBreakdown[doctor.id] = {
                    doctorName: doctor.name,
                    totalPatients: 0,
                    paidPatients: 0,
                    unpaidPatients: 0,
                    doctorPayment: 0,
                    clinicEarning: 0,
                    totalRevenue: 0,
                };
            }
            const doctorSummary = daySummary.doctorBreakdown[doctor.id];
            doctorSummary.totalPatients++;

            if (app.paymentStatus === 'Paid') {
                daySummary.paidPatients++;
                doctorSummary.paidPatients++;
                const amount = app.amountPaid || 0;
                
                const hasManualFee = app.manualFee !== null && app.manualFee !== undefined;
                const doctorEarning = hasManualFee
                    ? app.manualFee - (doctor.clinicShare || 0)
                    : (doctor.fees || 0);

                const clinicShare = app.paymentMethod === 'Free' ? 0 : (doctor.clinicShare || 0);
                
                daySummary.clinicEarning += clinicShare;
                daySummary.doctorPayment += doctorEarning;
                doctorSummary.clinicEarning += clinicShare;
                doctorSummary.doctorPayment += doctorEarning;
                doctorSummary.totalRevenue += amount;
                
                if(app.paymentMethod === 'Cash') daySummary.cash += amount;
                if(app.paymentMethod === 'UPI') daySummary.upi += amount;
                if(app.paymentMethod === 'Card') daySummary.card += amount;
                daySummary.total += amount;
            } else {
                 if (app.paymentMethod !== 'Free') {
                    daySummary.unpaidPatients++;
                    doctorSummary.unpaidPatients++;
                 }
            }
        }
    });

    return dailyData;
  }
  
  const getSimpleDailyPrintableContent = () => {
    const reportDate = format(new Date(), 'PP');
    const start = parseISO(startDate);
    const end = parseISO(endDate);
    const dailyData = getDailySummaryData();

    const dailyRows = Object.values(dailyData).map(day => `
        <tr style="background-color: #f2f2f2; font-weight: bold;">
            <td style="padding: 6px; border: 1px solid #999;">${format(parseISO(day.date), 'dd-MM-yyyy')}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: center;">${day.totalPatients}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: center;">${day.paidPatients}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: center;">${day.unpaidPatients}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(day.doctorPayment)}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(day.clinicEarning)}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(day.cash)}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(day.upi)}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(day.total)}</td>
        </tr>
    `).join('');
    
    const totals = Object.values(dailyData).reduce((acc, day) => {
        acc.totalPatients += day.totalPatients;
        acc.paidPatients += day.paidPatients;
        acc.unpaidPatients += day.unpaidPatients;
        acc.doctorPayment += day.doctorPayment;
        acc.clinicEarning += day.clinicEarning;
        acc.cash += day.cash;
        acc.upi += day.upi;
        acc.total += day.total;
        return acc;
    }, { totalPatients: 0, paidPatients: 0, unpaidPatients: 0, doctorPayment: 0, clinicEarning: 0, cash: 0, upi: 0, total: 0 });

    return `
      <div style="font-family: Arial, sans-serif; color: black; width: 297mm; min-height: 210mm; margin: auto; padding: 20px; background: white; font-size: 10px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="font-size: 16px; font-weight: bold; margin: 0;">Daily Performance Report</h1>
          <p style="font-size: 11px; margin: 0;">Health Nest Bardhaman</p>
          <p style="font-size: 11px; margin: 0;">Report for period: ${isValid(start) ? format(start, 'PP') : ''} to ${isValid(end) ? format(end, 'PP') : ''}</p>
          <p style="font-size: 11px; margin: 0;">Generated on: ${reportDate}</p>
        </div>
        <h2 style="font-size: 13px; font-weight: bold; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Daily Performance Summary</h2>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #e0e0e0;">
              <th style="padding: 6px; border: 1px solid #999; text-align: left;">Date</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: center;">Total Patients</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: center;">Paid Patients</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: center;">Unpaid Patients</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Doctor Earnings</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Clinic Earnings</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Cash</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">UPI</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>${dailyRows}</tbody>
          <tfoot style="font-weight: bold; background-color: #e0e0e0;">
             <tr>
                <td style="padding: 6px; border: 1px solid #999;">Gross Total</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: center;">${totals.totalPatients}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: center;">${totals.paidPatients}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: center;">${totals.unpaidPatients}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.doctorPayment)}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.clinicEarning)}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.cash)}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.upi)}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.total)}</td>
            </tr>
          </tfoot>
        </table>
        <div style="position: absolute; bottom: 20px; width: calc(100% - 40px); text-align: center; font-size: 9px; color: #777;">This is an auto-generated report.</div>
      </div>
    `;
  };

  const getDetailedDailyPrintableContent = () => {
    const reportDate = format(new Date(), 'PP');
    const start = parseISO(startDate);
    const end = parseISO(endDate);
    const dailyData = getDailySummaryData();

    const dailyRows = Object.values(dailyData).map(day => {
        if (day.totalPatients === 0) {
            return `
            <tr style="background-color: #f2f2f2; font-weight: bold;">
                <td style="padding: 6px; border: 1px solid #999;" colspan="9">${format(parseISO(day.date), 'dd-MM-yyyy')} - No Appointments</td>
            </tr>
            `;
        }

        const doctorRows = Object.values(day.doctorBreakdown).map(doc => `
            <tr style="font-size: 9px; background-color: #f9f9f9;">
                <td style="padding: 4px; border: 1px solid #ccc; text-align: right;"><em>${doc.doctorName}</em></td>
                <td style="padding: 4px; border: 1px solid #ccc; text-align: center;">${doc.totalPatients}</td>
                <td style="padding: 4px; border: 1px solid #ccc; text-align: center;">${doc.paidPatients}</td>
                <td style="padding: 4px; border: 1px solid #ccc; text-align: center;">${doc.unpaidPatients}</td>
                <td style="padding: 4px; border: 1px solid #ccc; text-align: right;">${formatCurrency(doc.totalRevenue)}</td>
                <td style="padding: 4px; border: 1px solid #ccc; text-align: right;">${formatCurrency(doc.doctorPayment)}</td>
                <td style="padding: 4px; border: 1px solid #ccc; text-align: right;">${formatCurrency(doc.clinicEarning)}</td>
                <td colspan="2"></td>
            </tr>
        `).join('');

        return `
        <tr style="background-color: #e0e0e0; font-weight: bold;">
            <td style="padding: 6px; border: 1px solid #999;">${format(parseISO(day.date), 'dd-MM-yyyy')}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: center;">${day.totalPatients}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: center;">${day.paidPatients}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: center;">${day.unpaidPatients}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(day.doctorPayment + day.clinicEarning)}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(day.doctorPayment)}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(day.clinicEarning)}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(day.cash)}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(day.total)}</td>
        </tr>
        ${doctorRows}
    `}).join('');
    
    const totals = Object.values(dailyData).reduce((acc, day) => {
        acc.totalPatients += day.totalPatients;
        acc.paidPatients += day.paidPatients;
        acc.unpaidPatients += day.unpaidPatients;
        acc.doctorPayment += day.doctorPayment;
        acc.clinicEarning += day.clinicEarning;
        acc.cash += day.cash;
        acc.upi += day.upi;
        acc.total += day.total;
        return acc;
    }, { totalPatients: 0, paidPatients: 0, unpaidPatients: 0, doctorPayment: 0, clinicEarning: 0, cash: 0, upi: 0, total: 0 });

    return `
      <div style="font-family: Arial, sans-serif; color: black; width: 297mm; min-height: 210mm; margin: auto; padding: 20px; background: white; font-size: 10px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="font-size: 16px; font-weight: bold; margin: 0;">Data Checkup Report</h1>
          <p style="font-size: 11px; margin: 0;">Health Nest Bardhaman</p>
          <p style="font-size: 11px; margin: 0;">Report for period: ${isValid(start) ? format(start, 'PP') : ''} to ${isValid(end) ? format(end, 'PP') : ''}</p>
          <p style="font-size: 11px; margin: 0;">Generated on: ${reportDate}</p>
        </div>

        <h2 style="font-size: 13px; font-weight: bold; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Daily Performance Summary</h2>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #d0d0d0;">
              <th style="padding: 6px; border: 1px solid #999; text-align: left;">Date / Doctor</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: center;">Total Appt.</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: center;">Paid Appt.</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: center;">Unpaid Appt.</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Total Revenue</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Doctor Earnings</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Clinic Earnings</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Cash</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${dailyRows}
          </tbody>
          <tfoot style="font-weight: bold; background-color: #d0d0d0;">
             <tr>
                <td style="padding: 6px; border: 1px solid #999;">Gross Total</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: center;">${totals.totalPatients}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: center;">${totals.paidPatients}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: center;">${totals.unpaidPatients}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.doctorPayment + totals.clinicEarning)}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.doctorPayment)}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.clinicEarning)}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.cash)}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.total)}</td>
            </tr>
          </tfoot>
        </table>
        
        <div style="position: absolute; bottom: 20px; width: calc(100% - 40px); text-align: center; font-size: 9px; color: #777;">
            This is an auto-generated report.
        </div>
      </div>
    `;
  };
  
  const getDoctorPrintableContent = () => {
    const reportDate = format(new Date(), 'PP');
    const start = parseISO(startDate);
    const end = parseISO(endDate);

    const doctorRows = doctorPerformance.map(d => {
        const totalAppointments = d.paidAppointments + d.unpaidAppointments;
        return `
        <tr>
            <td style="padding: 6px; border: 1px solid #999;">${d.doctor.name}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: center;">${totalAppointments}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: center;">${d.unpaidAppointments}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: center;">${d.paidAppointments}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(d.totalRevenue)}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(d.clinicEarnings)}</td>
            <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(d.doctorEarnings)}</td>
        </tr>
    `}).join('');

    const totals = doctorPerformance.reduce((acc, d) => {
        acc.totalAppointments += (d.paidAppointments + d.unpaidAppointments);
        acc.unpaidAppointments += d.unpaidAppointments;
        acc.paidAppointments += d.paidAppointments;
        acc.totalRevenue += d.totalRevenue;
        acc.clinicEarnings += d.clinicEarnings;
        acc.doctorEarnings += d.doctorEarnings;
        return acc;
    }, { totalAppointments: 0, unpaidAppointments: 0, paidAppointments: 0, totalRevenue: 0, clinicEarnings: 0, doctorEarnings: 0 });

    return `
      <div style="font-family: Arial, sans-serif; color: black; width: 297mm; min-height: 210mm; margin: auto; padding: 20px; background: white; font-size: 10px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="font-size: 16px; font-weight: bold; margin: 0;">Doctor-wise Performance Report</h1>
          <p style="font-size: 11px; margin: 0;">Health Nest Bardhaman</p>
          <p style="font-size: 11px; margin: 0;">Report for period: ${isValid(start) ? format(start, 'PP') : ''} to ${isValid(end) ? format(end, 'PP') : ''}</p>
          <p style="font-size: 11px; margin: 0;">Generated on: ${reportDate}</p>
        </div>

        <h2 style="font-size: 13px; font-weight: bold; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Doctor Performance Summary</h2>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #f2f2f2;">
              <th style="padding: 6px; border: 1px solid #999; text-align: left;">Doctor</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: center;">Total Appt.</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: center;">Unpaid Appt.</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: center;">Paid Appt.</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Total Revenue</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Clinic Earnings</th>
              <th style="padding: 6px; border: 1px solid #999; text-align: right;">Doctor Earnings</th>
            </tr>
          </thead>
          <tbody>
            ${doctorRows}
          </tbody>
          <tfoot style="font-weight: bold;">
             <tr>
                <td style="padding: 6px; border: 1px solid #999;">Gross Total</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: center;">${totals.totalAppointments}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: center;">${totals.unpaidAppointments}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: center;">${totals.paidAppointments}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.totalRevenue)}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.clinicEarnings)}</td>
                <td style="padding: 6px; border: 1px solid #999; text-align: right;">${formatCurrency(totals.doctorEarnings)}</td>
            </tr>
          </tfoot>
        </table>
        
        <div style="position: absolute; bottom: 20px; width: calc(100% - 40px); text-align: center; font-size: 9px; color: #777;">
            This is an auto-generated report.
        </div>
      </div>
    `;
  }

  const handlePrintOrView = (type: 'daily' | 'doctor' | 'checkup', viewOnly: boolean) => {
    let content = '';
    if (type === 'daily') {
        content = getSimpleDailyPrintableContent();
    } else if (type === 'checkup') {
        content = getDetailedDailyPrintableContent();
    } else {
        content = getDoctorPrintableContent();
    }
    
    const reportWindow = window.open('', '_blank');
    if (reportWindow) {
      reportWindow.document.write('<html><head><title>Clinic Performance Report</title>');
      reportWindow.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } @page { size: A3 landscape; margin: 0; } }</style>');
      reportWindow.document.write('</head><body>');
      reportWindow.document.write(content);
      reportWindow.document.write('</body></html>');
      reportWindow.document.close();
      reportWindow.focus();
      if (!viewOnly) {
        setTimeout(() => {
          reportWindow.print();
          reportWindow.close();
        }, 250);
      }
    }
  };


  return (
    <div className="space-y-6">
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
            <div>
                <CardTitle>Clinic Performance</CardTitle>
                <CardDescription>
                    Generate a performance report for a selected date range.
                </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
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
                <div className="flex gap-2">
                    <Button onClick={() => handlePrintOrView('doctor', true)} disabled={loading} variant="outline" size="icon" title="View Doctor Report">
                        <Eye className="h-4 w-4" />
                    </Button>
                    <Button onClick={() => handlePrintOrView('doctor', false)} disabled={loading} variant="outline">
                        <Printer className="mr-2 h-4 w-4" />
                        Doctor Report
                    </Button>
                </div>
                 <div className="flex gap-2">
                    <Button onClick={() => handlePrintOrView('daily', true)} disabled={loading} variant="outline" size="icon" title="View Daily Report">
                        <Eye className="h-4 w-4" />
                    </Button>
                    <Button onClick={() => handlePrintOrView('daily', false)} disabled={loading}>
                        <Printer className="mr-2 h-4 w-4" />
                        Daily Report
                    </Button>
                </div>
                <div className="flex gap-2">
                     <Button onClick={() => handlePrintOrView('checkup', true)} disabled={loading} variant="outline" size="icon" title="View Data Checkup">
                        <Eye className="h-4 w-4" />
                    </Button>
                    <Button onClick={() => handlePrintOrView('checkup', false)} disabled={loading} variant="secondary">
                        <Printer className="mr-2 h-4 w-4" />
                        Data Checkup
                    </Button>
                </div>
            </div>
        </div>
      </CardHeader>
      <CardContent>
         <Table>
            <TableHeader>
                <TableRow>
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
                        <TableCell colSpan={5} className="h-24 text-center">
                            <Skeleton className="h-6 w-full" />
                        </TableCell>
                    </TableRow>
                ) : (
                    <TableRow>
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
    
    <Card>
        <CardHeader>
            <CardTitle>Payment Method Performance</CardTitle>
            <CardDescription>
                A breakdown of revenue by payment method in the selected date range.
            </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Cash</CardTitle>
                <IndianRupee className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(paymentMethodSummary.Cash)}</div>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">UPI</CardTitle>
                <IndianRupee className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(paymentMethodSummary.UPI)}</div>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Card</CardTitle>
                <IndianRupee className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(paymentMethodSummary.Card)}</div>
                </CardContent>
            </Card>
                <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Free</CardTitle>
                <IndianRupee className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(paymentMethodSummary.Free)}</div>
                </CardContent>
            </Card>
        </CardContent>
    </Card>

    <Card>
        <CardHeader>
            <CardTitle>Doctor-wise Performance</CardTitle>
            <CardDescription>
                A breakdown of appointments and earnings for each doctor in the selected date range.
            </CardDescription>
        </CardHeader>
        <CardContent>
             <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Doctor</TableHead>
                        <TableHead className="text-center">Paid Appointments</TableHead>
                        <TableHead className="text-center">Unpaid Appointments</TableHead>
                        <TableHead className="text-right">Total Revenue</TableHead>
                        <TableHead className="text-right">Clinic Earnings</TableHead>
                        <TableHead className="text-right">Doctor Earnings</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {loading ? (
                         Array.from({length: 3}).map((_, i) => (
                            <TableRow key={i}>
                                <TableCell colSpan={6}><Skeleton className="h-8 w-full"/></TableCell>
                            </TableRow>
                         ))
                    ) : doctorPerformance.length > 0 ? (
                        doctorPerformance.filter(d => d.paidAppointments > 0 || d.unpaidAppointments > 0).map(d => (
                            <TableRow key={d.doctor.id}>
                                <TableCell className="font-medium">
                                    <div className="flex items-center gap-3">
                                      <Avatar>
                                        <AvatarImage src={d.doctor.profile_image_url} alt={d.doctor.name} />
                                        <AvatarFallback>
                                          {d.doctor.name.charAt(0)}
                                        </AvatarFallback>
                                      </Avatar>
                                      <span>{d.doctor.name}</span>
                                    </div>
                                </TableCell>
                                <TableCell className="text-center font-medium">{d.paidAppointments}</TableCell>
                                <TableCell className="text-center font-medium">{d.unpaidAppointments}</TableCell>
                                <TableCell className="text-right">{formatCurrency(d.totalRevenue)}</TableCell>
                                <TableCell className="text-right">{formatCurrency(d.clinicEarnings)}</TableCell>
                                <TableCell className="text-right font-semibold text-green-600">{formatCurrency(d.doctorEarnings)}</TableCell>
                            </TableRow>
                        ))
                    ) : (
                        <TableRow>
                            <TableCell colSpan={6} className="text-center h-24">
                                No doctor performance data for this period.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </CardContent>
    </Card>
    </div>
  );
}
