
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
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Patient, PatientReport, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, addDays, isToday, isTomorrow, parse, isValid } from 'date-fns';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { AlertCircle, CalendarCheck } from 'lucide-react';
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
                    
                    const patient = patients.find(p => p.id === report.patientId);
                    const doctor = doctors.find(d => d.id === report.doctorId);

                    if (patient && doctor) {
                        const isTargetDoctor = doctor.name.toUpperCase().includes('SOUMYADEEP GHOSH');
                        const formattedDate = format(followUpDate, 'dd/MM');
                        const isTargetDate = ['09/03', '10/03', '11/03'].includes(formattedDate);

                        if (isTargetDoctor && isTargetDate) {
                            filteredFollowUps.push({
                                patient,
                                doctor,
                                report,
                                followUpDate,
                            });
                        }
                    }
                }
            });
            setFollowUps(filteredFollowUps.sort((a,b) => a.followUpDate.getTime() - b.followUpDate.getTime()));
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Follow-up Tracking</CardTitle>
        <CardDescription>
          Patients assigned to Dr. Soumyadeep Ghosh with follow-up due on 09/03, 10/03, or 11/03.
        </CardDescription>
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
              There are no follow-ups for Dr. Soumyadeep Ghosh on the selected dates.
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
                        <Badge variant="default">
                            Due {format(followUpDate, 'MMM d')}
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
