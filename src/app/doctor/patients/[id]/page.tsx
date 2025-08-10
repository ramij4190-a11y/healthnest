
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { UploadCloud, Save, FileText } from 'lucide-react';
import { doc, getDoc, collection, getDocs, query, where, addDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Patient, Appointment, PatientReport } from '@/lib/types';
import { notFound, useParams } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';


const LOGGED_IN_DOCTOR_ID = 'doc2';

export default function PatientDetailPage() {
  const params = useParams();
  const patientId = params.id as string;
  const [patient, setPatient] = useState<Patient | null>(null);
  const [patientAppointments, setPatientAppointments] = useState<Appointment[]>([]);
  const [patientReports, setPatientReports] = useState<PatientReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [newReportDetails, setNewReportDetails] = useState('');
  const [newReportTitle, setNewReportTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const fetchPatientData = async () => {
    if (!patientId) return;
    setLoading(true);
    try {
      const patientDocRef = doc(db, 'patient', patientId);
      const patientDoc = await getDoc(patientDocRef);

      if (patientDoc.exists()) {
        const patientData = { id: patientDoc.id, ...patientDoc.data() } as Patient;
        setPatient(patientData);
        
        const appointmentsQuery = query(collection(db, 'appointment'), where('patientId', '==', patientId));
        const appointmentsSnapshot = await getDocs(appointmentsQuery);
        setPatientAppointments(appointmentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment)));

        const reportsQuery = query(collection(db, 'patientreport'), where('patientId', '==', patientId));
        const reportsSnapshot = await getDocs(reportsQuery);
        setPatientReports(reportsSnapshot.docs.map(doc => ({id: doc.id, ...doc.data()} as PatientReport)));

      } else {
        notFound();
      }
    } catch (error) {
      console.error("Error fetching patient data:", error);
      toast({
        title: 'Error',
        description: 'Failed to fetch patient data.',
        variant: 'destructive',
      });
      notFound();
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    fetchPatientData();
  }, [patientId]);

  const handleSubmitReport = async () => {
    if (!newReportTitle || !newReportDetails) {
        toast({
            title: 'Error',
            description: 'Please fill out both the title and details for the report.',
            variant: 'destructive',
        });
        return;
    }

    setIsSubmitting(true);
    try {
        await addDoc(collection(db, 'patientreport'), {
            patientId: patientId,
            doctorId: LOGGED_IN_DOCTOR_ID,
            submittedDate: format(new Date(), 'yyyy-MM-dd'),
            title: newReportTitle,
            details: newReportDetails,
            attachmentUrl: '', // Optional: implement file upload logic here
        });
        toast({
            title: 'Success',
            description: 'New report has been submitted successfully.',
        });
        setNewReportTitle('');
        setNewReportDetails('');
        fetchPatientData(); // Refresh reports
    } catch (error) {
        console.error("Error submitting report:", error);
        toast({
            title: 'Error',
            description: 'Failed to submit the new report.',
            variant: 'destructive',
        });
    } finally {
        setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
        <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-1 flex flex-col gap-6">
                <Card>
                    <CardHeader className="flex-row gap-4 items-center">
                        <Skeleton className="h-20 w-20 rounded-full" />
                        <div className="space-y-2">
                            <Skeleton className="h-6 w-32" />
                            <Skeleton className="h-4 w-24" />
                        </div>
                    </CardHeader>
                    <CardContent><Skeleton className="h-20 w-full" /></CardContent>
                </Card>
                <Card>
                    <CardHeader><Skeleton className="h-8 w-1/2" /></CardHeader>
                    <CardContent><Skeleton className="h-32 w-full" /></CardContent>
                </Card>
            </div>
            <div className="lg:col-span-2 flex flex-col gap-6">
                <Card>
                    <CardHeader><Skeleton className="h-8 w-1/3" /><Skeleton className="h-4 w-2/3" /></CardHeader>
                    <CardContent className="space-y-6">
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-10 w-full" />
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader><Skeleton className="h-8 w-1/2" /></CardHeader>
                    <CardContent><Skeleton className="h-40 w-full" /></CardContent>
                </Card>
            </div>
        </div>
    )
  }

  if (!patient) {
    return notFound();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-1 flex flex-col gap-6">
        <Card>
          <CardHeader className="flex-row gap-4 items-center">
             <Avatar className="h-20 w-20 border">
                <AvatarImage src={patient.profile_image_url} alt={patient.name} data-ai-hint="person" />
                <AvatarFallback>{patient.name.charAt(0)}</AvatarFallback>
            </Avatar>
            <div>
                 <CardTitle className="text-2xl">{patient.name}</CardTitle>
                 <CardDescription>{patient.age} years old, {patient.gender}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <h3 className="font-semibold text-lg mb-2">Medical History</h3>
            <p className="text-muted-foreground">{patient.medicalHistory}</p>
          </CardContent>
        </Card>
        <Card>
            <CardHeader>
                <CardTitle>Appointment History</CardTitle>
            </CardHeader>
            <CardContent>
                 <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Status</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {patientAppointments.map(app => (
                            <TableRow key={app.id}>
                                <TableCell>{app.date}</TableCell>
                                <TableCell>
                                    <Badge variant={app.status === 'Completed' ? 'default' : app.status === 'Pending' ? 'secondary' : 'destructive'} className={app.status === 'Completed' ? 'bg-green-500/80 text-white' : ''}>{app.status}</Badge>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-2 flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Submit New Report</CardTitle>
            <CardDescription>
              Add prescriptions, medicines, and optionally upload patient reports.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
             <div className="space-y-2">
              <Label htmlFor="report-title">Report Title</Label>
              <Input id="report-title" placeholder="e.g., Follow-up Consultation" value={newReportTitle} onChange={(e) => setNewReportTitle(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prescription">Prescription & Details</Label>
              <Textarea id="prescription" placeholder="e.g., Take twice daily after meals..." rows={4} value={newReportDetails} onChange={(e) => setNewReportDetails(e.target.value)} />
            </div>
            
             <div className="space-y-2">
                <Label htmlFor="report-file">Upload Report (Optional)</Label>
                <div className="flex items-center gap-4">
                    <Input id="report-file" type="file" className="flex-1" />
                    <Button variant="outline" disabled>
                        <UploadCloud className="mr-2 h-4 w-4" />
                        Upload
                    </Button>
                </div>
            </div>
            <Separator />
            <div className="flex justify-end">
                <Button onClick={handleSubmitReport} disabled={isSubmitting}>
                    {isSubmitting ? 'Submitting...' : <><Save className="mr-2 h-4 w-4" />Submit Report</>}
                </Button>
            </div>
          </CardContent>
        </Card>
        <Card>
            <CardHeader>
                <CardTitle>Patient Report History</CardTitle>
            </CardHeader>
            <CardContent>
                 <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Title</TableHead>
                            <TableHead>Doctor</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {patientReports.map(report => (
                            <TableRow key={report.id}>
                                <TableCell>{report.submittedDate}</TableCell>
                                <TableCell className="font-medium flex items-center gap-2"><FileText className="h-4 w-4 text-muted-foreground" />{report.title}</TableCell>
                                <TableCell>Dr. Lee</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
