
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
import { Download } from 'lucide-react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Patient, PatientReport } from '@/lib/types';
import { useToast } from "@/hooks/use-toast";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function DataExportPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [reports, setReports] = useState<PatientReport[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [ageFilter, setAgeFilter] = useState<string>('');

  useEffect(() => {
    const unsubPatients = onSnapshot(query(collection(db, 'patient')), (snapshot) => {
        setPatients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient)));
    });

    const unsubReports = onSnapshot(query(collection(db, 'patientreport')), (snapshot) => {
        setReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PatientReport)));
        setLoading(false);
    }, (error) => {
        toast({ title: 'Error', description: 'Could not fetch reports.', variant: 'destructive' });
        setLoading(false);
    });

    return () => {
        unsubPatients();
        unsubReports();
    }
  }, [toast]);

  const handleExportData = () => {
    setIsExporting(true);
    try {
        if (!startDate || !endDate) {
            toast({ title: "Error", description: "Please select both a start and end date.", variant: "destructive" });
            setIsExporting(false);
            return;
        }

        const age = parseInt(ageFilter, 10);
        
        let patientIdFilter: Set<string> | null = null;

        if (!isNaN(age) && age > 0) {
            patientIdFilter = new Set(
                patients
                    .filter(p => p.age > age)
                    .map(p => p.id)
            );
        }

        const filteredReports = reports.filter(report => {
            if (!report.submittedDate) return false;
            const dateMatch = report.submittedDate >= startDate && report.submittedDate <= endDate;
            if (!dateMatch) return false;

            if (patientIdFilter) {
                return patientIdFilter.has(report.patientId);
            }
            return true;
        });

        if (filteredReports.length === 0) {
            toast({ title: "No Data", description: "No reports found for the selected criteria." });
            setIsExporting(false);
            return;
        }

        const dataToExport = filteredReports.map(report => {
            const patient = patients.find(p => p.id === report.patientId);
            return {
                patientName: patient?.name || 'N/A',
                patientPhone: patient?.phone || 'N/A',
                patientAge: patient?.age || 'N/A',
                patientGender: patient?.gender || 'N/A',
                reportDate: report.submittedDate,
                complaintAndHistory: report.complaintNextPastHistory?.replace(/"/g, '""').replace(/\n/g, ' ') || '',
            };
        });

        const csvContent = [
            '"Patient Name","Phone","Age","Gender","Report Date","Complaint and Past History"',
            ...dataToExport.map(item => 
                `"${item.patientName}","${item.patientPhone}","${item.patientAge}","${item.patientGender}","${item.reportDate}","${item.complaintAndHistory}"`
            )
        ].join('\n');

        const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `patient_history_export_${startDate}_to_${endDate}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        toast({ title: "Success", description: "Patient history data has been exported." });

    } catch (error) {
        console.error("Export error:", error);
        toast({ title: "Error", description: "Failed to export data.", variant: "destructive" });
    } finally {
        setIsExporting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Data Export</CardTitle>
        <CardDescription>
          Export various data sets from the clinic application as CSV files.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="p-4 border rounded-lg space-y-4">
            <div className='flex-grow'>
                <h3 className="font-semibold">Patient History Export</h3>
                <p className="text-sm text-muted-foreground">
                    Exports a CSV file containing patient details and their complete "Complaint & Past History" from every report within a selected date range.
                </p>
            </div>
             <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="grid w-full sm:w-auto gap-1.5">
                    <Label htmlFor="start-date">Start Date</Label>
                    <Input
                        id="start-date"
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full sm:w-[180px]"
                    />
                </div>
                <div className="grid w-full sm:w-auto gap-1.5">
                     <Label htmlFor="end-date">End Date</Label>
                    <Input
                        id="end-date"
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full sm:w-[180px]"
                    />
                </div>
                 <div className="grid w-full sm:w-auto gap-1.5">
                     <Label htmlFor="age-filter">Above Age</Label>
                    <Input
                        id="age-filter"
                        type="number"
                        placeholder="e.g., 50"
                        value={ageFilter}
                        onChange={(e) => setAgeFilter(e.target.value)}
                        className="w-full sm:w-[120px]"
                    />
                </div>
                <div className="w-full sm:w-auto self-end">
                    <Button onClick={handleExportData} disabled={isExporting || loading} className="w-full sm:w-auto">
                        <Download className="mr-2 h-4 w-4" />
                        {isExporting ? 'Exporting...' : 'Export Patient History'}
                    </Button>
                </div>
            </div>
        </div>
      </CardContent>
    </Card>
  );
}
