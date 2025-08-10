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
import { UploadCloud, Save } from 'lucide-react';
import { doc, getDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Patient, Appointment } from '@/lib/types';
import { notFound } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';

export default function PatientDetailPage({ params }: { params: { id: string } }) {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [patientAppointments, setPatientAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPatientData = async () => {
      if (!params.id) return;
      try {
        const patientDocRef = doc(db, 'patient', params.id);
        const patientDoc = await getDoc(patientDocRef);

        if (patientDoc.exists()) {
          setPatient({ id: patientDoc.id, ...patientDoc.data() } as Patient);
          
          const appointmentsQuery = query(collection(db, 'appointment'), where('patientId', '==', params.id));
          const appointmentsSnapshot = await getDocs(appointmentsQuery);
          setPatientAppointments(appointmentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment)));

        } else {
          notFound();
        }
      } catch (error) {
        console.error("Error fetching patient data:", error);
        notFound();
      } finally {
        setLoading(false);
      }
    };

    fetchPatientData();
  }, [params.id]);

  if (loading) {
    return (
        <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-1 flex flex-col gap-6">
                <Card>
                    <CardHeader><Skeleton className="h-12 w-12 rounded-full" /><div className="space-y-2"><Skeleton className="h-6 w-32" /><Skeleton className="h-4 w-24" /></div></CardHeader>
                    <CardContent><Skeleton className="h-20 w-full" /></CardContent>
                </Card>
                <Card>
                    <CardHeader><Skeleton className="h-8 w-1/2" /></CardHeader>
                    <CardContent><Skeleton className="h-32 w-full" /></CardContent>
                </Card>
            </div>
            <div className="lg:col-span-2">
                <Card>
                    <CardHeader><Skeleton className="h-8 w-1/3" /><Skeleton className="h-4 w-2/3" /></CardHeader>
                    <CardContent className="space-y-6">
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-10 w-full" />
                    </CardContent>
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
                <AvatarImage src={patient.profile_image_url} alt={patient.name} />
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

      <div className="lg:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle>Submit New Report</CardTitle>
            <CardDescription>
              Add prescriptions, medicines, and upload patient reports.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="prescription">Prescription Details</Label>
              <Textarea id="prescription" placeholder="e.g., Take twice daily after meals..." rows={4} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="medicines">Medicines</Label>
              <Textarea id="medicines" placeholder="e.g., Paracetamol 500mg..." rows={4} />
            </div>
             <div className="space-y-2">
                <Label htmlFor="report-file">Upload Report</Label>
                <div className="flex items-center gap-4">
                    <Input id="report-file" type="file" className="flex-1" />
                    <Button variant="outline">
                        <UploadCloud className="mr-2 h-4 w-4" />
                        Upload
                    </Button>
                </div>
            </div>
            <Separator />
            <div className="flex justify-end">
                <Button>
                    <Save className="mr-2 h-4 w-4" />
                    Submit Report
                </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
