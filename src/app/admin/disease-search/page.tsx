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
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Patient, PatientReport } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Search, User, Pill, ChevronLeft, ChevronRight } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

export default function DiseaseSearchPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [reports, setReports] = useState<PatientReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInputValue, setSearchInputValue] = useState('');
  const [appliedSearchQuery, setAppliedSearchQuery] = useState('');
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;
  
  const { toast } = useToast();

  useEffect(() => {
    setLoading(true);
    
    const unsubPatients = onSnapshot(query(collection(db, 'patient'), orderBy('name')), (snapshot) => {
      setPatients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient)));
    }, (error) => {
      console.error("Error fetching patients:", error);
      toast({ title: 'Error', description: 'Could not fetch patients.', variant: 'destructive' });
    });

    const unsubReports = onSnapshot(collection(db, 'patientreport'), (snapshot) => {
        setReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PatientReport)));
        setLoading(false);
    });

    return () => {
        unsubPatients();
        unsubReports();
    };
  }, [toast]);

  const handleSearchClick = () => {
      setAppliedSearchQuery(searchInputValue);
      setCurrentPage(1);
  };

  const filteredPatients = patients.filter(patient => {
    const queryStr = appliedSearchQuery.toLowerCase().trim();
    if (!queryStr) return true;

    // 1. Search in patient profile
    const nameMatch = patient.name.toLowerCase().includes(queryStr);
    const baseHistoryMatch = (patient.medicalHistory || '').toLowerCase().includes(queryStr);
    const phoneMatch = (patient.phone || '').toLowerCase().includes(queryStr);
    const uniqueIdMatch = (patient.uniqueId || '').toLowerCase().includes(queryStr);

    if (nameMatch || baseHistoryMatch || phoneMatch || uniqueIdMatch) return true;

    // 2. Deep search in all reports for this patient
    const patientReports = reports.filter(r => r.patientId === patient.id);
    const reportMatch = patientReports.some(report => {
        const titleMatch = (report.title || '').toLowerCase().includes(queryStr);
        const complaintMatch = (report.chiefComplaint || '').toLowerCase().includes(queryStr);
        const reportHistoryMatch = (report.complaintNextPastHistory || '').toLowerCase().includes(queryStr);
        const investigationMatch = (report.investigation || '').toLowerCase().includes(queryStr);
        const prescriptionMatch = report.prescriptions?.some(p => 
            p.medicine.toLowerCase().includes(queryStr) || 
            (p.note || '').toLowerCase().includes(queryStr)
        );
        
        return titleMatch || complaintMatch || reportHistoryMatch || investigationMatch || prescriptionMatch;
    });

    return reportMatch;
  });

  const totalPages = Math.ceil(filteredPatients.length / itemsPerPage);
  const paginatedPatients = filteredPatients.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Disease & Prescription Deep Search</CardTitle>
          <CardDescription>
            Search through all patient reports for specific diseases (e.g., Post TB, COPD, Asthma) or medicines.
          </CardDescription>
          <div className="pt-4 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Type disease (COPD, T2DM...), medicine, or name..."
                className="pl-9"
                value={searchInputValue}
                onChange={(e) => setSearchInputValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearchClick()}
              />
            </div>
            <Button onClick={handleSearchClick}>Search</Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : (
            <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Patient</TableHead>
                  <TableHead>Age/Gender</TableHead>
                  <TableHead>Medical History Summary</TableHead>
                  <TableHead>Common Prescriptions</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedPatients.map((patient) => {
                    const patientReports = reports
                        .filter(r => r.patientId === patient.id)
                        .sort((a, b) => new Date(b.submittedDate).getTime() - new Date(a.submittedDate).getTime());
                    
                    const allMedicines = Array.from(new Set(
                        patientReports.flatMap(r => r.prescriptions?.map(p => p.medicine) || [])
                    )).slice(0, 3);

                    return (
                        <TableRow key={patient.id}>
                            <TableCell>
                            <div className="flex items-center gap-3">
                                <Avatar>
                                <AvatarImage src={patient.profile_image_url} alt={patient.name} />
                                <AvatarFallback><User className="h-4 w-4" /></AvatarFallback>
                                </Avatar>
                                <div>
                                <p className="font-medium">{patient.name}</p>
                                <p className="text-xs text-muted-foreground">{patient.phone}</p>
                                </div>
                            </div>
                            </TableCell>
                            <TableCell>
                            {patient.age}Y / {patient.gender}
                            </TableCell>
                            <TableCell className="max-w-[300px]">
                                <div className="space-y-1">
                                    <span className="text-sm line-clamp-1 block">
                                        <strong>Base:</strong> {patient.medicalHistory || 'None'}
                                    </span>
                                    {patientReports.length > 0 && (
                                        <div className="flex flex-wrap gap-1">
                                            {patientReports.slice(0, 2).map((r, i) => (
                                                <Badge key={i} variant="outline" className="text-[10px] bg-primary/5">
                                                    {r.title}
                                                </Badge>
                                            ))}
                                            {patientReports.length > 2 && <span className="text-[10px] text-muted-foreground">...</span>}
                                        </div>
                                    )}
                                </div>
                            </TableCell>
                            <TableCell>
                                <div className="flex flex-wrap gap-1">
                                    {allMedicines.length > 0 ? allMedicines.map((med, idx) => (
                                        <Badge key={idx} variant="secondary" className="text-[10px] py-0">
                                            <Pill className="h-2 w-2 mr-1" /> {med}
                                        </Badge>
                                    )) : <span className="text-xs text-muted-foreground italic">No medicines recorded</span>}
                                </div>
                            </TableCell>
                            <TableCell className="text-right">
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={`/admin/patients`}>View Records</Link>
                            </Button>
                            </TableCell>
                        </TableRow>
                    );
                })}
                {paginatedPatients.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      No patients found matching your search criteria.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>

             <div className="flex items-center justify-between space-x-2 py-4">
                <div className="text-sm text-muted-foreground">
                    Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredPatients.length)} of {filteredPatients.length} entries
                </div>
                <div className="flex items-center space-x-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                    >
                        <ChevronLeft className="h-4 w-4 mr-1" /> Previous
                    </Button>
                    <div className="text-sm font-medium">Page {currentPage} of {totalPages || 1}</div>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages || totalPages === 0}
                    >
                        Next <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                </div>
            </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
