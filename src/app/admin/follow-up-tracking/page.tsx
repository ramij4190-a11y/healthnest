'use client';

import { useEffect, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Patient, PatientReport, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, addDays, parse, isValid, isToday, isTomorrow } from 'date-fns';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { CalendarCheck, Printer } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

type FollowUpInfo = {
  patient: Patient;
  doctor: Doctor;
  report: PatientReport;
  followUpDate: Date;
};

export default function FollowUpTrackingPage() {
  const [followUps, setFollowUps] = useState<FollowUpInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    setLoading(true);

    const qReports = query(collection(db, 'patientreport'));
    const qPatients = query(collection(db, 'patient'));
    const qDoctors = query(collection(db, 'doctor'));

    let reports: PatientReport[] = [];
    let patients: Patient[] = [];
    let doctors: Doctor[] = [];

    const processFollowUps = () => {
        if (reports.length > 0 && patients.length > 0 && doctors.length > 0) {
            const filteredFollowUps: FollowUpInfo[] = [];

            reports.forEach(report => {
                if (report.followUpDays && report.submittedDate) {
                    const submittedDate = parse(report.submittedDate, 'yyyy-MM-dd', new Date());
                    if (!isValid(submittedDate)) return;

                    const followUpDays = parseInt(report.followUpDays, 10);
                    if (isNaN(followUpDays)) return;

                    const followUpDate = addDays(submittedDate, followUpDays);
                    
                    // Filter: Only Today or Tomorrow
                    if (!(isToday(followUpDate) || isTomorrow(followUpDate))) return;

                    const patient = patients.find(p => p.id === report.patientId);
                    const doctor = doctors.find(d => d.id === report.doctorId);

                    if (patient && doctor) {
                        filteredFollowUps.push({
                            patient,
                            doctor,
                            report,
                            followUpDate,
                        });
                    }
                }
            });
            setFollowUps(filteredFollowUps.sort((a,b) => a.followUpDate.getTime() - b.followUpDate.getTime()));
            setLoading(false);
        } else if (patients.length > 0 && doctors.length > 0) {
            // Even if no reports yet, if we've fetched patients and doctors, we can stop loading
            setLoading(false);
        }
    };

    const unsubReports = onSnapshot(qReports, snapshot => {
      reports = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PatientReport));
      processFollowUps();
    }, (error) => {
        toast({ title: 'Error', description: 'Could not fetch reports.', variant: 'destructive' });
    });

    const unsubPatients = onSnapshot(qPatients, snapshot => {
      patients = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient));
      processFollowUps();
    });

    const unsubDoctors = onSnapshot(qDoctors, snapshot => {
      doctors = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor));
      processFollowUps();
    });

    return () => {
      unsubReports();
      unsubPatients();
      unsubDoctors();
    };
  }, [toast]);

  const getPrintableHtml = () => {
    const reportDate = format(new Date(), 'dd/MM/yyyy HH:mm');
    return `
      <div style="font-family: Arial, sans-serif; color: black; padding: 20px; background: white;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="font-size: 24px; font-weight: bold; margin: 0; color: #1e3a8a;">Health Nest Bardhaman</h1>
          <p style="font-size: 14px; margin: 5px 0;">Follow-up Tracking List (Today & Tomorrow)</p>
          <p style="font-size: 12px; color: #666;">Generated on: ${reportDate}</p>
        </div>
        
        <div style="margin-bottom: 20px; border-bottom: 2px solid #1e3a8a; padding-bottom: 10px;">
          <p><strong>Tracking Follow-ups due today and tomorrow</strong></p>
        </div>

        <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
          <thead>
            <tr style="background-color: #f2f2f2;">
              <th style="padding: 10px; border: 1px solid #ddd; text-align: left; width: 50px;">Sr. No.</th>
              <th style="padding: 10px; border: 1px solid #ddd; text-align: left;">Patient Name</th>
              <th style="padding: 10px; border: 1px solid #ddd; text-align: left;">Contact</th>
              <th style="padding: 10px; border: 1px solid #ddd; text-align: center;">Due Date</th>
              <th style="padding: 10px; border: 1px solid #ddd; text-align: left;">Doctor</th>
              <th style="padding: 10px; border: 1px solid #ddd; text-align: left;">Last Complaint</th>
            </tr>
          </thead>
          <tbody>
            ${followUps.map((item, index) => `
              <tr>
                <td style="padding: 10px; border: 1px solid #ddd; text-align: center;">${index + 1}</td>
                <td style="padding: 10px; border: 1px solid #ddd;"><strong>${item.patient.name}</strong></td>
                <td style="padding: 10px; border: 1px solid #ddd;">${item.patient.phone}</td>
                <td style="padding: 10px; border: 1px solid #ddd; text-align: center;">${format(item.followUpDate, 'dd/MM/yyyy')}</td>
                <td style="padding: 10px; border: 1px solid #ddd;">${item.doctor.name}</td>
                <td style="padding: 10px; border: 1px solid #ddd;">${item.report.chiefComplaint || 'N/A'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div style="margin-top: 30px; text-align: center; font-size: 10px; color: #999;">
          This is an automatically generated patient tracking document.
        </div>
      </div>
    `;
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast({ title: 'Error', description: 'Please allow pop-ups to print.', variant: 'destructive' });
      return;
    }
    printWindow.document.write('<html><head><title>Follow-up Tracking List</title>');
    printWindow.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; } @page { size: A4; margin: 10mm; } }</style>');
    printWindow.document.write('</head><body>');
    printWindow.document.write(getPrintableHtml());
    printWindow.document.write('</body></html>');
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <CardTitle>Follow-up Tracking (Today & Tomorrow)</CardTitle>
            <CardDescription>
              Patients with a doctor-assigned follow-up due today or tomorrow based on their clinical reports.
            </CardDescription>
          </div>
          <Button onClick={handlePrint} disabled={loading || followUps.length === 0} variant="outline">
            <Printer className="mr-2 h-4 w-4" />
            Print List
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : followUps.length === 0 ? (
          <div className="text-center py-10">
            <CalendarCheck className="mx-auto h-12 w-12 text-muted-foreground" />
            <h3 className="mt-4 text-lg font-semibold">No Follow-ups Found</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              There are no follow-ups scheduled for today or tomorrow.
            </p>
          </div>
        ) : (
          <Accordion type="single" collapsible className="w-full">
            {followUps.map(({ patient, doctor, report, followUpDate }) => (
              <AccordionItem value={report.id} key={report.id}>
                <AccordionTrigger>
                    <div className="flex justify-between items-center w-full pr-4">
                        <div className="flex items-center gap-4 text-left">
                             <Avatar>
                                <AvatarImage src={patient.profile_image_url} alt={patient.name} />
                                <AvatarFallback>{patient.name.charAt(0)}</AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col">
                                <span className="font-semibold">{patient.name}</span>
                                <span className="text-sm text-muted-foreground">{patient.phone}</span>
                            </div>
                        </div>
                        <div className="text-sm text-muted-foreground hidden md:block">
                            Assigned by: <span className="font-medium text-foreground">{doctor.name}</span>
                        </div>
                        <Badge variant={isToday(followUpDate) ? "destructive" : "default"}>
                            {isToday(followUpDate) ? "Due Today" : "Due Tomorrow"} ({format(followUpDate, 'MMM d')})
                        </Badge>
                    </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="p-4 bg-muted/50 rounded-md">
                    <h4 className="font-semibold mb-2">Report Details from {report.submittedDate}</h4>
                    <div className="space-y-2 text-sm">
                        {report.chiefComplaint && <p><strong>Complaint:</strong> {report.chiefComplaint}</p>}
                        {report.prescriptions && report.prescriptions.length > 0 && (
                            <div>
                                <strong>Prescriptions:</strong>
                                <ul className="list-disc pl-5">
                                    {report.prescriptions.map((p, i) => (
                                        <li key={i}>{p.medicine}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                         {report.investigation && <p><strong>Investigation:</strong> {report.investigation}</p>}
                         <p className="font-bold text-primary">
                           <strong>Follow-up assigned for {report.followUpDays} days after report date.</strong>
                         </p>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}
      </CardContent>
    </Card>
  );
}
