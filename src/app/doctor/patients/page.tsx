
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ArrowRight } from 'lucide-react';
import { collection, getDocs, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Patient } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';


export default function DoctorPatientsPage() {
  const [loggedInDoctorId, setLoggedInDoctorId] = useState<string | null>(null);
  const [myPatients, setMyPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    const doctorId = localStorage.getItem('loggedInDoctorId');
    setLoggedInDoctorId(doctorId);
  }, []);

  useEffect(() => {
    if (!loggedInDoctorId) {
      if(typeof window !== 'undefined') {
          setLoading(false);
      }
      return;
    }

    const q = query(collection(db, 'patient'), where('assignedDoctorId', '==', loggedInDoctorId));
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
        setMyPatients(
          querySnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Patient))
        );
        setLoading(false);
    }, (error) => {
        console.error("Error fetching patients:", error);
        toast({
          title: "Error",
          description: "Could not fetch your patients.",
          variant: "destructive",
        })
        setLoading(false);
    });
    
    return () => unsubscribe();
  }, [loggedInDoctorId, toast]);

  if (loading) {
    return (
        <Card>
            <CardHeader>
                <Skeleton className="h-8 w-1/4" />
                <Skeleton className="h-4 w-1/2" />
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                </div>
            </CardContent>
        </Card>
    );
  }

  if (!loggedInDoctorId) {
    return (
      <div className="flex items-center justify-center h-full">
        <p>Please <Link href="/login/doctor" className="underline text-primary">log in</Link> to view your patients.</p>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>My Patients</CardTitle>
        <CardDescription>
          A list of all patients assigned to you.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sr. No.</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Gender</TableHead>
              <TableHead>Age</TableHead>
              <TableHead>Last Visit</TableHead>
              <TableHead className="text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {myPatients.length > 0 ? (
              myPatients.map((patient, index) => (
                  <TableRow key={patient.id}>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarImage src={patient.profile_image_url} alt={patient.name} />
                          <AvatarFallback>
                            {patient.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <span>{patient.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>{patient.gender}</TableCell>
                    <TableCell>{patient.age}</TableCell>
                    <TableCell>{patient.lastVisit}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="outline" size="sm">
                          <Link href={`/doctor/patients/${patient.id}`}>
                              View Details <ArrowRight className="ml-2 h-4 w-4" />
                          </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
              ))
            ) : (
                <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                        You have no patients assigned to you yet.
                    </TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
