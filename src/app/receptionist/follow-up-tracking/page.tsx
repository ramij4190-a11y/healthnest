'use client';

import { useEffect, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Patient, PatientReport, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, addDays, parse, isValid, isWithinInterval, startOfDay, endOfDay } from 'date-fns';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { CalendarCheck, Search } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type FollowUpInfo = {
  patient: Patient;
  doctor: Doctor;
  report: PatientReport;
  followUpDate: Date;
};

export default function FollowUpTrackingPage() {
  const [followUps, setFollowUps] = useState<FollowUpInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [daysRange, setDaysRange] = useState<number>(5);
  const { toast } = useToast();

  const [allData, setAllData] = useState<{
    reports: PatientReport[];
    patients: Patient[];
    doctors: Doctor[];
  }>({ reports: [], patients: [], doctors: [] });

  useEffect(() => {
    setLoading(true);

    const unsubReports = onSnapshot(query(collection(db, 'patientreport')), snapshot => {
      const reports = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PatientReport));
      setAllData(prev => ({ ...prev, reports }));
    });

    const unsubPatients = onSnapshot(query(collection(db, 'patient')), snapshot => {
      const patients = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient));
      setAllData(prev => ({ ...prev, patients }));
    });

    const unsubDoctors = onSnapshot(query(collection(db, 'doctor')), snapshot => {
      const doctors = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor));
      setAllData(prev => ({ ...prev, doctors }));
    });

    return () => {
      unsubReports();
      unsubPatients();
      unsubDoctors();
    };
  }, []);

  useEffect(() => {
    const { reports, patients, doctors } = allData;
    if (reports.length > 0 || patients.length > 0 || doctors.length > 0) {
        const filteredFollowUps: FollowUpInfo[] = [];
        
        const now = new Date();
        const start = startOfDay(now);
        const end = endOfDay(addDays(now, daysRange));

        reports.forEach(report => {
            if (report.followUpDays && report.submittedDate) {
                const submittedDate = parse(report.submittedDate, 'yyyy-MM-dd', new Date());
                if (!isValid(submittedDate)) return;

                const followUpDaysNum = parseInt(report.followUpDays, 10);
                if (isNaN(followUpDaysNum)) return;

                const followUpDate = addDays(submittedDate, followUpDaysNum);
                
                if (!isWithinInterval(followUpDate, { start, end })) return;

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
        
        filteredFollowUps.sort((a, b) => a.followUpDate.getTime() - b.followUpDate.getTime());
        setFollowUps(filteredFollowUps);
        setLoading(false);
    }
  }, [allData, daysRange]);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <CardTitle>Follow-up Tracking</CardTitle>
            <CardDescription>
              Monitor patients due for consultation in the coming days.
            </CardDescription>
          </div>
          <div className="flex items-center gap-3 bg-muted/50 p-2 rounded-lg border">
            <Label htmlFor="days-range" className="text-sm font-medium whitespace-nowrap">Show for next:</Label>
            <div className="flex items-center gap-2">
                <Input
                    id="days-range"
                    type="number"
                    min={1}
                    max={365}
                    value={daysRange}
                    onChange={(e) => setDaysRange(parseInt(e.target.value) || 1)}
                    className="w-20 h-9"
                />
                <span className="text-sm text-muted-foreground">days</span>
            </div>
          </div>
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
              No patients are scheduled for follow-ups within the next {daysRange} days.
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
                                <span className="text-sm text-muted-foreground">{patient.phone} | Dr. {doctor.name.replace('Dr. ', '')}</span>
                            </div>
                        </div>
                        <Badge variant={followUpDate < startOfDay(new Date()) ? "destructive" : "outline"}>
                            Due: {format(followUpDate, 'PPP')}
                        </Badge>
                    </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="p-4 bg-muted/50 rounded-md border mt-2">
                    <h4 className="font-semibold mb-2">Original Visit: {report.submittedDate}</h4>
                    <div className="space-y-3 text-sm">
                        {report.chiefComplaint && (
                            <div>
                                <p className="font-medium text-muted-foreground uppercase text-[10px] tracking-wider">Complaint</p>
                                <p>{report.chiefComplaint}</p>
                            </div>
                        )}
                        {report.prescriptions && report.prescriptions.length > 0 && (
                            <div>
                                <p className="font-medium text-muted-foreground uppercase text-[10px] tracking-wider">Prescriptions</p>
                                <ul className="list-disc pl-5 mt-1">
                                    {report.prescriptions.map((p, i) => (
                                        <li key={i}>{p.medicine} ({p.dose})</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                         {report.investigation && (
                            <div>
                                <p className="font-medium text-muted-foreground uppercase text-[10px] tracking-wider">Investigation</p>
                                <p>{report.investigation}</p>
                            </div>
                         )}
                         <div className="pt-2 border-t">
                            <p className="font-bold text-primary italic">
                                Assigned for follow-up {report.followUpDays} days after the initial report.
                            </p>
                         </div>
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
